import { expect, test } from "bun:test";
import { FakeProvider, callTool, say, type ScriptStep } from "../llm/providers/fake";
import { textOf } from "../llm/types";
import { FakeSandbox } from "../sandbox/fake";
import { planTodos, singleTodo } from "./planner";

const store = { key: "store", title: "Store", detail: "Export useStore.", role: "coder", files: ["src/lib/store.ts"] };

function plan(script: ScriptStep[], background?: string) {
  const llm = new FakeProvider(script);
  const registry = { forRole: () => ({ provider: "fake", model: "fake", maxTokens: 64_000, llm }) };
  const sandbox = new FakeSandbox({ "package.json": '{"dependencies":{"react":"19"}}', "src/App.tsx": "" });
  return { llm, todos: planTodos({ prompt: "a crm", ...(background ? { background } : {}) }, { sandbox, registry }) };
}

test("plans from the request, the background and the current project", async () => {
  const wire = { key: "wire-app", title: "Wire", detail: "Use it.", role: "coder", dependsOn: ["store"] };
  const { llm, todos } = plan([callTool("t1", "plan", { todos: [store, wire] })], "Chosen design: paper");
  expect(await todos).toEqual([{ ...store, role: "coder", dependsOn: [] }, { ...wire, role: "coder", files: [] }]);
  const [request] = llm.requests;
  expect(request!.maxTokens).toBe(32_000);
  const text = textOf(request!.messages[0]!.content);
  for (const part of ["a crm", "Chosen design: paper", "src/App.tsx", "react@19"]) expect(text).toContain(part);
});

test("explains broken plans to the model", async () => {
  const broken = { todos: [store, store, { ...store, key: "view", dependsOn: ["nope"] }] };
  const { llm, todos } = plan([callTool("t1", "plan", broken), callTool("t2", "plan", { todos: [store] })]);
  expect(await todos).toHaveLength(1);
  const [result] = llm.requests[1]!.messages.at(-1)!.content;
  expect(result).toMatchObject({ content: expect.stringMatching(/"store" is used twice.*unknown todo "nope"/) });
});

test("falls back to one todo when no plan can be made", async () => {
  expect(await plan([say("?"), say("?"), say("?")]).todos).toEqual([singleTodo("a crm")]);
});
