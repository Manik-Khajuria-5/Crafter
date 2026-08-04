import { describe, expect, test } from "bun:test";
import type { AgentEvent } from "@crafter/shared";
import { runAgentLoop } from "../agent/loop";
import { FakeSandbox } from "../sandbox/fake";
import { codingTools } from "../tools/registry";
import { FakeProvider, say } from "./providers/fake";
import { UsageMeter, costOf, priceFor } from "./pricing";

const usage = { inputTokens: 1_000_000, outputTokens: 100_000, cacheReadTokens: 2_000_000, cacheWriteTokens: 400_000 };

describe("costOf", () => {
  test("prices every token kind per million", () => {
    expect(costOf("claude-sonnet-5-5", usage)).toBe(2 + 1 + 0.2 + 1);
    expect(costOf("claude-opus-5-5", { ...usage, cacheReadTokens: 0, cacheWriteTokens: 0 })).toBe(6);
  });

  test("resolves provider-prefixed names and prices unknown models at zero", () => {
    expect(priceFor("anthropic:claude-haiku-5-5")?.input).toBe(0.1);
    expect(costOf("some-local-model", usage)).toBe(0);
  });
});

test("UsageMeter accumulates calls and cost per model", () => {
  const meter = new UsageMeter();
  meter.record("claude-haiku-5-5", usage);
  meter.record("claude-haiku-5-5", usage);
  meter.record("claude-opus-5-5", { ...usage, cacheReadTokens: 0, cacheWriteTokens: 0 });
  expect(meter.totals()["claude-haiku-5-5"]).toMatchObject({ calls: 2, usage: { inputTokens: 2_000_000 } });
  expect(meter.costUsd).toBeCloseTo(6 + 2 * (0.1 + 0.05 + 0.02 + 0.05), 6);
});

test("the loop emits a usage event per model call", async () => {
  const events: AgentEvent[] = [];
  await runAgentLoop("hi", {
    llm: new FakeProvider([say("hello")]),
    model: "fake-model",
    maxTokens: 10,
    system: "s",
    tools: codingTools(),
    context: { sandbox: new FakeSandbox() },
    prices: { "fake-model": { input: 1, output: 2, cacheRead: 0, cacheWrite: 0 } },
    onEvent: (event) => {
      events.push(event);
    },
  });
  expect(events.filter((event) => event.type === "usage")).toEqual([{ type: "usage", inputTokens: 10, outputTokens: 5, costUsd: 0.00002 }]);
});
