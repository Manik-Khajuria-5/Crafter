import { describe, expect, test } from "bun:test";
import { FakeProvider, callTool, reply } from "../llm/providers/fake";
import { FakeSandbox } from "../sandbox/fake";
import { runCommandTool } from "../tools/command";
import { codingTools } from "../tools/registry";
import { CANCELLED_TOOL_CALL, runAgentLoop, type AgentLoopOptions } from "./loop";

function options(provider: FakeProvider, sandbox: FakeSandbox, signal: AbortSignal): AgentLoopOptions {
  return { llm: provider, model: "m", maxTokens: 10, system: "s", tools: codingTools(), context: { sandbox }, signal };
}

describe("aborting a run", () => {
  test("stops when the model call is aborted mid-stream", async () => {
    const controller = new AbortController();
    const provider = new FakeProvider([
      () => {
        controller.abort();
        throw Object.assign(new Error("aborted"), { name: "AbortError" });
      },
    ]);
    const result = await runAgentLoop("go", options(provider, new FakeSandbox(), controller.signal));
    expect(result).toMatchObject({ status: "aborted", steps: 0 });
  });

  test("cancels the remaining tool calls of a turn and keeps history valid", async () => {
    const controller = new AbortController();
    const sandbox = new FakeSandbox().onExec("npm install", () => {
      controller.abort();
      return { exitCode: 0, stdout: "added 1 package", stderr: "" };
    });
    const provider = new FakeProvider([
      reply([
        { type: "tool_use", id: "t1", name: "run_command", input: { command: "npm install zod" } },
        { type: "tool_use", id: "t2", name: "write_file", input: { path: "a.ts", content: "x" } },
      ]),
    ]);
    const result = await runAgentLoop("go", options(provider, sandbox, controller.signal));
    expect(result).toMatchObject({ status: "aborted", steps: 1 });
    expect(sandbox.file("a.ts")).toBeUndefined();
    expect(result.messages.at(-1)!.content).toEqual([
      expect.objectContaining({ toolUseId: "t1", isError: false }),
      { type: "tool_result", toolUseId: "t2", content: CANCELLED_TOOL_CALL, isError: true },
    ]);
  });

  test("passes the loop signal to tools", async () => {
    const controller = new AbortController();
    const sandbox = new FakeSandbox().onExec("ls", { exitCode: 0, stdout: "", stderr: "" });
    const provider = new FakeProvider([callTool("t1", "run_command", { command: "ls" })]);
    const run = runAgentLoop("go", { ...options(provider, sandbox, controller.signal), maxSteps: 1 });
    await run;
    expect(sandbox.commands[0]!.options.signal).toBe(controller.signal);
  });
});

test("run_command reports a cancelled command", async () => {
  const controller = new AbortController();
  controller.abort();
  const result = await runCommandTool.run({ command: "npm test", timeoutSeconds: 5 }, { sandbox: new FakeSandbox(), signal: controller.signal });
  expect(result).toEqual({ ok: false, output: "command was cancelled: npm test" });
});
