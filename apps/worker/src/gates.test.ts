import { expect, test } from "bun:test";
import { gateProvider, type GateAnswers } from "@crafter/agents/testing";
import type { AgentEvent, RunJob } from "@crafter/shared";
import type { Decisions } from "./decisions";
import { promptWithAnswers, runGates } from "./gates";

const start: RunJob = { runId: crypto.randomUUID(), projectId: crypto.randomUUID(), prompt: "a shop", kind: "start" };

async function gates(answers: GateAnswers, firstBuild = true, job: RunJob = start, decisions: Decisions = { answers: [], preferences: [] }) {
  const llm = gateProvider(answers);
  const events: AgentEvent[] = [];
  const sizes: boolean[] = [];
  const verdict = await runGates(job, {
    registry: { forRole: () => ({ provider: "fake", model: "fake", maxTokens: 100, llm }) },
    onEvent: (event) => void events.push(event),
    complexity: { read: async () => sizes.at(-1) ?? (job.kind === "continue" ? true : null), write: async (value) => void sizes.push(value) },
    decisions,
    saveDesigns: async (designs) => designs.map(({ title }, index) => ({ id: `d${index + 1}`, title })),
    history: [],
    firstBuild,
  });
  return { verdict, sizes, asked: llm.requests.map((request) => request.tools![0]!.name).sort(), events: events.filter((event) => event.type !== "usage") };
}

test("a clear request goes straight to the build and its size is remembered", async () => {
  expect(await gates({})).toEqual({
    verdict: "build",
    sizes: [false],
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

test("a big request pauses to let the user pick a design, once", async () => {
  const html = "<html><body>shop</body></html>";
  const big = { complexity: { reason: "big", isComplex: true }, design: { title: "Calm", html } };
  const variants = ["d1", "d2", "d3"].map((id) => ({ id, title: "Calm", previewUrl: `/runs/${start.runId}/designs/${id}` }));
  expect(await gates(big)).toMatchObject({ verdict: "paused", events: [{ type: "select_design", variants }] });
  const job: RunJob = { ...start, kind: "continue" };
  expect((await gates(big, true, job, { lastPause: "clarification_needed", answers: [], preferences: [] })).asked).toEqual(["design", "design", "design", "preferences"]);
  expect(await gates(big, true, job, { lastPause: "select_design", answers: [], preferences: [] })).toMatchObject({ verdict: "build", asked: [] });
});

test("style questions come before the designs and are asked once", async () => {
  const big = { complexity: { reason: "big", isComplex: true }, preferences: { questions: [{ question: "Light or dark?" }] } };
  expect(await gates(big)).toMatchObject({ verdict: "paused", events: [{ type: "ui_preference_needed", questions: [{ id: "p1", question: "Light or dark?" }] }] });
  const answered: Decisions = { lastPause: "ui_preference_needed", answers: [], preferences: [{ questionId: "p1", question: "Light or dark?", answer: "Dark" }] };
  const { verdict, asked } = await gates(big, true, { ...start, kind: "continue" }, answered);
  expect(verdict).toBe("build");
  expect(asked).not.toContain("preferences");
});
