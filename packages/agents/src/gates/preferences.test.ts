import { expect, test } from "bun:test";
import { gateProvider } from "./open-gates";
import { describePreferences, uiPreferenceQuestions } from "./preferences";

const ask = (preferences: unknown) => {
  const llm = gateProvider({ preferences });
  return uiPreferenceQuestions("a crm", { registry: { forRole: () => ({ provider: "fake", model: "fake", maxTokens: 100, llm }) } });
};

test("style questions get their own ids and distinct options", async () => {
  const questions = [{ question: "Light or dark?", options: ["Light", "Dark", "dark"] }, { question: "Any colour you like?" }];
  expect(await ask({ questions })).toEqual([
    { id: "p1", question: "Light or dark?", options: ["Light", "dark"] },
    { id: "p2", question: "Any colour you like?" },
  ]);
});

test("no usable questions means no pause", async () => {
  expect(await ask({ questions: "none" })).toEqual([]);
});

test("answers read as a style brief", () => {
  expect(describePreferences([])).toBe("");
  expect(describePreferences([{ questionId: "p1", question: "Light or dark?", answer: "Dark" }])).toBe("Style the user asked for:\n- Light or dark? Dark");
});
