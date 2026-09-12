import { expect, test } from "bun:test";
import { FakeProvider, callTool, say, type ScriptStep } from "../llm/providers/fake";
import { FakeSandbox } from "../sandbox/fake";
import { runTester } from "./tester";

async function review(script: ScriptStep[]) {
  const llm = new FakeProvider(script);
  const verdict = await runTester(
    { title: "Review", detail: "A todo app." },
    { sandbox: new FakeSandbox(), registry: { forRole: () => ({ provider: "fake", model: "fake", maxTokens: 100, llm }) }, onEvent: () => undefined },
  );
  return { llm, verdict };
}

test("returns the issues it reported and cannot write files", async () => {
  const issues = [{ message: "The delete button has no handler", file: "src/Todo.tsx" }];
  const { llm, verdict } = await review([callTool("t1", "report_verdict", { passed: false, issues }), say("Found one issue.")]);
  expect(verdict).toEqual({ passed: false, issues, conclusive: true });
  expect(llm.requests[0]!.tools!.map((tool) => tool.name)).toEqual(["read_file", "list_files", "run_command", "report_verdict"]);
});

test("a contradicting verdict is sent back", async () => {
  const { llm, verdict } = await review([
    callTool("t1", "report_verdict", { passed: false }),
    callTool("t2", "report_verdict", { passed: true }),
    say("Fine."),
  ]);
  expect(verdict).toEqual({ passed: true, issues: [], conclusive: true });
  expect(llm.requests[1]!.messages.at(-1)!.content[0]).toMatchObject({ isError: true, content: expect.stringContaining("list issues exactly when") });
});

test("a review without a verdict does not block the build", async () => {
  expect((await review([say("Looks fine to me.")])).verdict).toEqual({ passed: true, issues: [], conclusive: false });
});
