import { expect, test } from "bun:test";
import { gateProvider, type GateAnswers } from "@crafter/agents/testing";
import type { AgentEvent, RunJob } from "@crafter/shared";
import { promptWithAnswers, runGates } from "./gates";

const start: RunJob = { runId: crypto.randomUUID(), projectId: crypto.randomUUID(), prompt: "a shop", kind: "start" };

async function gates(answers: GateAnswers, firstBuild = true) {
  const llm = gateProvider(answers);
  const events: AgentEvent[] = [];
  const sizes: boolean[] = [];
  const verdict = await runGates(start, {
    registry: { forRole: () => ({ provider: "fake", model: "fake", maxTokens: 100, llm }) },
    onEvent: (event) => void events.push(event),
    complexity: { read: async () => null, write: async (value) => void sizes.push(value) },
    history: [],
    firstBuild,
  });
  return { verdict, sizes, asked: llm.requests.map((request) => request.tools![0]!.name).sort(), events: events.filter((event) => event.type !== "usage") };
}

test("a clear request goes straight to the build and its size is remembered", async () => {
  expect(await gates({ complexity: { reason: "big", isComplex: true } })).toEqual({
    verdict: "build",
    sizes: [true],
    asked: ["clarify", "complexity", "triage"],
    events: [],
  });
});

test("chat is answered without building", async () => {
  const { verdict, asked, events } = await gates({ triage: { kind: "chat", reply: "Hi!" } });
  expect(verdict).toBe("answered");
  expect(asked).toEqual(["triage"]);
  expect(events).toEqual([{ type: "assistant_text", text: "Hi!" }, { type: "run_completed", summary: "Hi!" }]);
});

test("an unclear request pauses with questions, but follow-ups never do", async () => {
  const clarify = { questions: [{ question: "What do you sell?" }] };
  expect(await gates({ clarify })).toMatchObject({
    verdict: "paused",
    events: [{ type: "clarification_needed", questions: [{ id: "q1", question: "What do you sell?" }] }],
  });
  expect(await gates({ clarify }, false)).toMatchObject({ verdict: "build", asked: ["triage"] });
});

test("answers become part of the prompt", () => {
  const answers = [{ questionId: "q1", question: "What do you sell?", answer: "Books" }];
  expect(promptWithAnswers("a shop", answers)).toBe("a shop\n\nMy answers to your questions:\n- What do you sell?\n  Books");
  expect(promptWithAnswers("a shop", [])).toContain("Choose sensible defaults");
});
