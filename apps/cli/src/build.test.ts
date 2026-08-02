import { expect, test } from "bun:test";
import { DevServer, FakeProvider, FakeSandbox, callTool, say, type LLMProvider, type ModelRole } from "@crafter/agents";
import type { AgentEvent } from "@crafter/shared";
import { buildApp } from "./build";
import { formatEvent } from "./format";

const ok = (stdout = "") => ({ exitCode: 0, stdout, stderr: "" });

function readySandbox() {
  return new FakeSandbox({ "package.json": "{}", "src/App.tsx": "export default 1;" })
    .onExec("test -f", ok())
    .onExec("curl", ok("200"))
    .onExec("tail -c", ok())
    .onExec("npx tsc", ok());
}

const registryFor = (llm: LLMProvider) => ({
  forRole: (_role: ModelRole) => ({ provider: "fake", model: "fake-model", maxTokens: 1000, llm }),
});

test("buildApp runs the coder against a live preview and reports completion", async () => {
  const sandbox = readySandbox();
  const provider = new FakeProvider([
    callTool("t1", "write_file", { path: "src/App.tsx", content: "export default 2;" }),
    say("Built a counter."),
  ]);
  const events: AgentEvent[] = [];
  const outcome = await buildApp("a counter", {
    sandbox,
    registry: registryFor(provider),
    devServer: new DevServer(sandbox, { sleep: async () => undefined }),
    onEvent: (event) => {
      events.push(event);
    },
  });

  expect(outcome.previewUrl).toBe("https://5173-fake-sandbox.sandbox.test");
  expect(outcome.result).toMatchObject({ status: "completed", repairs: 0 });
  expect(sandbox.file("src/App.tsx")).toBe("export default 2;");
  expect(provider.requests[0]!.system).toContain("src/App.tsx");
  expect(events.at(0)).toEqual({ type: "run_started", prompt: "a counter" });
  expect(events.at(-1)).toEqual({ type: "run_completed", summary: "Built a counter.", previewUrl: outcome.previewUrl });
});

test("formatEvent renders tool activity and hides noise", () => {
  expect(formatEvent({ type: "tool_call", callId: "1", name: "write_file", input: { path: "src/A.tsx" } })).toBe("  > write_file src/A.tsx\n");
  expect(formatEvent({ type: "tool_result", callId: "1", name: "x", ok: true, output: "" })).toBeUndefined();
  expect(formatEvent({ type: "run_failed", error: "boom" })).toBe("\nfailed: boom\n");
});
