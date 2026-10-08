import { expect, test } from "bun:test";
import { createLogger, type ModelCall } from "@crafter/shared";
import { Langfuse } from "./langfuse";

const logger = createLogger("trace-test", { level: "silent" });
const at = (second: number) => new Date(Date.UTC(2026, 9, 8, 0, 0, second));

const call = (changes: Partial<ModelCall>): ModelCall => ({ role: "coder", provider: "anthropic", model: "m", startedAt: at(0), endedAt: at(2), input: "secret prompt", ...changes });

type Sent = { type: string; body: Record<string, unknown> };

function langfuse(captureContent = false, status = 207) {
  const batches: Sent[][] = [];
  const client = new Langfuse({
    publicKey: "pk",
    secretKey: "sk",
    baseUrl: "http://langfuse.test",
    captureContent,
    logger,
    fetch: async (_url, init) => {
      batches.push(JSON.parse(String(init.body)).batch);
      return new Response("{}", { status });
    },
  });
  return { batches, client };
}

test("groups model calls under the agent that made them and leaves out prompts", async () => {
  const { batches, client } = langfuse();
  const trace = client.trace({ runId: "r1", projectId: "p1", kind: "start" });
  const agent = { id: "a1", title: "Store" };
  trace.observe(call({ role: "triage", tokens: { input: 10, output: 2, cacheRead: 0, cacheWrite: 0 }, costUsd: 0.5 }));
  trace.observe(call({ agent }));
  trace.observe(call({ agent, startedAt: at(3), endedAt: at(9), error: "Error: overloaded" }));
  await trace.finish();
  const sent = batches.flat();
  expect(sent.map(({ type }) => type)).toEqual(["trace-create", "span-create", "generation-create", "generation-create", "generation-create"]);
  expect(sent[1]!.body).toMatchObject({ id: "a1", traceId: "r1", name: "coder: Store", startTime: at(0).toISOString(), endTime: at(9).toISOString() });
  expect(sent[2]!.body).toMatchObject({ name: "triage", usageDetails: { input: 10 }, costDetails: { total: 0.5 } });
  expect(sent[4]!.body).toMatchObject({ parentObservationId: "a1", level: "ERROR", statusMessage: "Error: overloaded" });
  expect(JSON.stringify(sent)).not.toContain("secret prompt");
});

test("captures content only when asked and never fails the run", async () => {
  const { batches, client } = langfuse(true, 500);
  const trace = client.trace({ runId: "r1", projectId: "p1", kind: "start" });
  await trace.finish();
  expect(batches).toEqual([]);
  trace.observe(call({}));
  await trace.finish();
  expect(JSON.stringify(batches)).toContain("secret prompt");
});
