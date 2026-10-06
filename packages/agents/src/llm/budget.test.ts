import { expect, test } from "bun:test";
import { runAgentLoop } from "../agent/loop";
import { FakeSandbox } from "../sandbox/fake";
import { codingTools } from "../tools/registry";
import { StepsExhaustedError, withBudget } from "./budget";
import { FakeProvider, callTool, say } from "./providers/fake";

const model = (llm: FakeProvider) => ({ provider: "fake", model: "fake-model", maxTokens: 100, llm });
const request = { model: "fake-model", system: "", messages: [], maxTokens: 10 };

test("pays before every call and ends the loop when nothing is left", async () => {
  const llm = new FakeProvider([callTool("t1", "list_files", {}), callTool("t2", "list_files", {}), say("done")]);
  const paid: string[] = [];
  const registry = withBudget({ forRole: () => model(llm) }, async (provider) => paid.push(provider) <= 2);
  const coder = registry.forRole("coder");
  const result = await runAgentLoop("go", { ...coder, system: "", tools: codingTools(), context: { sandbox: new FakeSandbox() } });
  expect(result).toMatchObject({ status: "budget_exhausted", steps: 2 });
  expect(paid).toEqual(["fake", "fake", "fake"]);
  expect(llm.requests).toHaveLength(2);
});

test("never calls the model when the budget cannot be checked", async () => {
  const llm = new FakeProvider([say("hi")]);
  const broken = withBudget({ forRole: () => model(llm) }, () => Promise.reject(new Error("database down")));
  await expect(broken.forRole("triage").llm.complete(request)).rejects.toThrow("database down");
  const empty = withBudget({ forRole: () => model(llm) }, async () => false);
  await expect(empty.forRole("triage").llm.complete(request)).rejects.toBeInstanceOf(StepsExhaustedError);
  expect(llm.requests).toEqual([]);
});
