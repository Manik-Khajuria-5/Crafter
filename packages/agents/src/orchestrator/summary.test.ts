import { expect, test } from "bun:test";
import type { PlannedTodo } from "@crafter/shared";
import { FakeProvider, callTool, say } from "../llm/providers/fake";
import { textOf } from "../llm/types";
import { describeEarlierRuns, summarizeRun, type RunReport } from "./summary";

const todo = (key: string): PlannedTodo => ({ key, title: `The ${key}`, detail: "", role: "coder", dependsOn: [], files: [] });
const report: RunReport = {
  goal: "a crm",
  todos: [todo("list"), todo("chart")],
  states: new Map([["list", { status: "DONE", summary: "Works." }], ["chart", { status: "FAILED", summary: "clash" }]]),
  issues: [{ message: "Search ignores case" }],
};
const registryOf = (llm: FakeProvider) => ({ forRole: () => ({ provider: "fake", model: "fake", maxTokens: 100, llm }) });

test("the model sees finished work, failures and known problems", async () => {
  const llm = new FakeProvider([callTool("t1", "run_summary", { summary: "Your CRM lists contacts." })]);
  expect(await summarizeRun(report, { registry: registryOf(llm) })).toBe("Your CRM lists contacts.");
  const text = textOf(llm.requests[0]!.messages[0]!.content);
  for (const part of ["a crm", "[DONE] The list: Works.", "[FAILED] The chart: clash", "- Search ignores case"]) expect(text).toContain(part);
});

test("a broken summary never fails a finished run", async () => {
  const plain = "Built: The list. Not finished: The chart. Known problems: Search ignores case";
  expect(await summarizeRun(report, { registry: registryOf(new FakeProvider([say("?"), say("?"), say("?")])) })).toBe(plain);
  expect(await summarizeRun(report, { registry: registryOf(new FakeProvider([])) })).toBe(plain);
});

test("earlier runs become short lines", () => {
  const text = describeEarlierRuns([{ prompt: "a crm", summary: "Built it." }, { prompt: "x".repeat(400), summary: null }]);
  expect(text).toStartWith("- Asked: a crm\n  Result: Built it.\n- Asked: xxx");
  expect(text).toEndWith("…\n  Result: did not finish");
});
