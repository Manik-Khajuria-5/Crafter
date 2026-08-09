import { expect, test } from "bun:test";
import type { AgentEvent } from "@crafter/shared";
import { FakeProvider, callTool, say } from "../llm/providers/fake";
import type { ModelRole } from "../llm/registry";
import type { LLMProvider } from "../llm/types";
import { DevServer } from "../preview/dev-server";
import { FakeSandbox } from "../sandbox/fake";
import { runBuild } from "./build";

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

test("runBuild runs the coder against a live preview and reports completion", async () => {
  const sandbox = readySandbox();
  const provider = new FakeProvider([
    callTool("t1", "write_file", { path: "src/App.tsx", content: "export default 2;" }),
    say("Built a counter."),
  ]);
  const events: AgentEvent[] = [];
  const outcome = await runBuild("a counter", {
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

test("runBuild continues a conversation and reports a stop", async () => {
  const sandbox = readySandbox();
  const provider = new FakeProvider([say("never")]);
  const controller = new AbortController();
  controller.abort();
  const events: AgentEvent[] = [];
  const history = [{ role: "user" as const, content: [{ type: "text" as const, text: "first" }] }];
  await runBuild("second", {
    sandbox,
    registry: registryFor(provider),
    devServer: new DevServer(sandbox, { sleep: async () => undefined }),
    history,
    priorSummary: "Built a counter.",
    signal: controller.signal,
    onEvent: (event) => {
      events.push(event);
    },
  });
  expect(provider.requests).toHaveLength(0);
  expect(events.at(-1)).toEqual({ type: "run_stopped", reason: "stopped by user" });
});
