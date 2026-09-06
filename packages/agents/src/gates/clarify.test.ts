import { expect, test } from "bun:test";
import { FakeProvider, callTool, say, type ScriptStep } from "../llm/providers/fake";
import { clarifyingQuestions } from "./clarify";

const ask = (script: ScriptStep[]) => {
  const llm = new FakeProvider(script);
  const registry = { forRole: () => ({ provider: "fake", model: "fake", maxTokens: 100, llm }) };
  return { llm, questions: clarifyingQuestions("an app for my shop", { registry }) };
};

test("numbers questions and cleans up their options", async () => {
  const { questions } = ask([
    callTool("t", "clarify", {
      questions: [
        { question: " Who uses it? ", options: ["Customers", "customers", "Staff"] },
        { question: "What do you sell?", options: ["Books"] },
        { question: "How many products?" },
      ],
    }),
  ]);
  expect(await questions).toEqual([
    { id: "q1", question: "Who uses it?", options: ["customers", "Staff"] },
    { id: "q2", question: "What do you sell?" },
    { id: "q3", question: "How many products?" },
  ]);
});

test("limits how much the user is asked", async () => {
  const many = { questions: Array.from({ length: 4 }, (_, index) => ({ question: `Question ${index}?` })) };
  const { llm, questions } = ask([callTool("t1", "clarify", many), callTool("t2", "clarify", { questions: [] })]);
  expect(await questions).toEqual([]);
  expect(llm.requests).toHaveLength(2);
});

test("skips the questions when the model cannot produce them", async () => {
  expect(await ask([say("?"), say("?"), say("?")]).questions).toEqual([]);
});
