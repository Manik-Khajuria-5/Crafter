import { expect, test } from "bun:test";
import type { AgentEvent } from "@crafter/shared";
import { decisionsFrom } from "./decisions";

const answer = (text: string) => ({ questionId: "q1", question: "?", answer: text });
const questions = [{ id: "q1", question: "?" }];
const asked: AgentEvent[] = [
  { type: "clarification_needed", questions },
  { type: "run_resumed", answers: [answer("books")] },
  { type: "ui_preference_needed", questions },
  { type: "run_resumed", answers: [answer("dark")] },
  { type: "select_design", variants: [{ id: "d1", title: "Calm", previewUrl: "/x" }] },
];

test("each resume belongs to the question before it", () => {
  expect(decisionsFrom([...asked, { type: "run_resumed", designId: "d1" }])).toEqual({
    lastPause: "select_design",
    answers: [answer("books")],
    preferences: [answer("dark")],
    designId: "d1",
  });
});

test("skipped pauses and worker restarts add no decisions", () => {
  expect(decisionsFrom([])).toEqual({ answers: [], preferences: [] });
  expect(decisionsFrom([...asked, { type: "run_resumed" }, { type: "run_resumed" }]).designId).toBeUndefined();
});
