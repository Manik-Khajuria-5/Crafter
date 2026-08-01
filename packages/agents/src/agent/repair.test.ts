import { describe, expect, test } from "bun:test";
import type { AgentEvent } from "@crafter/shared";
import { FakeProvider, callTool, say } from "../llm/providers/fake";
import type { BuildError } from "../preview/build-errors";
import { FakeSandbox } from "../sandbox/fake";
import { codingTools } from "../tools/registry";
import type { AgentLoopOptions } from "./loop";
import { REPAIR_ERROR_LIMIT, repairPrompt, runWithRepair } from "./repair";

const broken: BuildError = { source: "typescript", file: "src/App.tsx", message: "src/App.tsx(1,1): error TS1005" };

function setup(provider: FakeProvider, checks: BuildError[][]) {
  const events: AgentEvent[] = [];
  let calls = 0;
  const loop: AgentLoopOptions = {
    llm: provider,
    model: "fake-model",
    maxTokens: 1000,
    system: "build apps",
    tools: codingTools(),
    context: { sandbox: new FakeSandbox() },
    onEvent: (event) => {
      events.push(event);
    },
  };
  const check = async () => checks[Math.min(calls++, checks.length - 1)]!;
  return { events, loop, check, checkCalls: () => calls };
}

describe("runWithRepair", () => {
  test("returns at once when the build is clean", async () => {
    const { loop, check, checkCalls } = setup(new FakeProvider([say("done")]), [[]]);
    const result = await runWithRepair("build", { loop, check });
    expect(result).toMatchObject({ status: "completed", repairs: 0, errors: [] });
    expect(checkCalls()).toBe(1);
  });

  test("feeds errors back, emits them and accumulates usage until clean", async () => {
    const provider = new FakeProvider([say("done"), callTool("t1", "write_file", { path: "src/App.tsx", content: "ok" }), say("fixed")]);
    const { loop, check, events } = setup(provider, [[broken], []]);
    const result = await runWithRepair("build", { loop, check });

    expect(result).toMatchObject({ status: "completed", repairs: 1, errors: [], steps: 3, text: "fixed" });
    expect(result.usage.inputTokens).toBe(30);
    expect(events.filter((event) => event.type === "build_error")).toEqual([
      { type: "build_error", message: broken.message, file: "src/App.tsx" },
    ]);
    const feedback = provider.requests[1]!.messages.at(-1)!;
    expect(feedback.role).toBe("user");
    expect(feedback.content[0]).toMatchObject({ type: "text", text: expect.stringContaining("repair attempt 1 of 3") });
  });

  test("stops after the repair cap and reports the remaining errors", async () => {
    const provider = new FakeProvider([say("a"), say("b"), say("c")]);
    const { loop, check } = setup(provider, [[broken]]);
    const result = await runWithRepair("build", { loop, check, maxRepairs: 2 });
    expect(result).toMatchObject({ status: "completed", repairs: 2, errors: [broken] });
    expect(provider.requests).toHaveLength(3);
  });

  test("does not check or repair a run that did not complete", async () => {
    const { loop, check, checkCalls } = setup(new FakeProvider([callTool("t1", "list_files", {})]), [[broken]]);
    const result = await runWithRepair("build", { loop: { ...loop, maxSteps: 1 }, check });
    expect(result).toMatchObject({ status: "max_steps", repairs: 0 });
    expect(checkCalls()).toBe(0);
  });
});

test("repairPrompt caps the listed errors", () => {
  const many = Array.from({ length: REPAIR_ERROR_LIMIT + 3 }, (_, index) => ({ ...broken, message: `e${index}` }));
  const prompt = repairPrompt(many, 2, 3);
  expect(prompt).toContain("repair attempt 2 of 3");
  expect(prompt).toContain("and 3 more errors.");
  expect(prompt).not.toContain(`e${REPAIR_ERROR_LIMIT}\n`);
});
