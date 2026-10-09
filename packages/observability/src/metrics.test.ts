import { expect, test } from "bun:test";
import { createHttpMetrics, createRegistry, createRunMetrics, watchGauge } from "./metrics";
import { opsHandler } from "./ops-server";

test("exposes requests, runs, model usage and live gauges", async () => {
  const registry = createRegistry("test");
  createHttpMetrics(registry)({ method: "GET", route: "/runs/:id", status: 200, seconds: 0.02 });
  const runs = createRunMetrics(registry);
  runs.runFinished("start", "ok", 42);
  const call = { role: "coder", provider: "anthropic", model: "m1", startedAt: new Date(0), endedAt: new Date(3_000) };
  runs.modelCalled({ ...call, tokens: { input: 100, output: 20, cacheRead: 0, cacheWrite: 0 }, costUsd: 0.25 });
  runs.modelCalled({ ...call, error: "overloaded" });
  watchGauge(registry, "crafter_queue_waiting", "Jobs waiting", async () => 7);

  const handle = opsHandler({ registry, checks: {} });
  const text = await (await handle(new Request("http://ops.test/metrics"))).text();
  expect(text).toContain('crafter_http_request_seconds_count{service="test",method="GET",route="/runs/:id",status="200"} 1');
  expect(text).toContain('crafter_runs_total{kind="start",outcome="ok",service="test"} 1');
  expect(text).toContain('crafter_model_calls_total{role="coder",model="m1",outcome="error",service="test"} 1');
  expect(text).toContain('crafter_model_tokens_total{model="m1",kind="input",service="test"} 100');
  expect(text).toContain('crafter_model_cost_usd_total{model="m1",service="test"} 0.25');
  expect(text).toContain('crafter_queue_waiting{service="test"} 7');
});

test("is ready only while every dependency answers in time", async () => {
  const registry = createRegistry("test");
  const status = async (checks: Record<string, () => Promise<unknown>>) => {
    const response = await opsHandler({ registry, checks, timeoutMs: 20 })(new Request("http://ops.test/ready"));
    const { checks: results } = (await response.json()) as { checks: Record<string, boolean> };
    return [response.status, results];
  };
  const up = async () => 1;
  expect(await status({ postgres: up, redis: up })).toEqual([200, { postgres: true, redis: true }]);
  expect(await status({ postgres: up, redis: () => Promise.reject(new Error("down")) })).toEqual([503, { postgres: true, redis: false }]);
  expect(await status({ postgres: () => new Promise(() => undefined) })).toEqual([503, { postgres: false }]);
});
