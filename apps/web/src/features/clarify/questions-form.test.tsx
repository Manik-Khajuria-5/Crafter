import { envelope, type AgentEvent } from "@crafter/shared/client";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, mock, test } from "bun:test";
import { feedReducer, initialFeed } from "@/features/run/events-reducer";
import type { SubmittedAnswer } from "@/lib/api/types";
import { pendingQuestions } from "./pending";
import { QuestionsForm } from "./questions-form";

const questions = [{ id: "q1", question: "Who is it for?", options: ["Teams", "Families"] }, { id: "q2", question: "What data?" }];

function setup() {
  const onSubmit = mock((_answers: SubmittedAnswer[]) => undefined);
  render(<QuestionsForm questions={questions} sending={false} error={null} onSubmit={onSubmit} />);
  return onSubmit;
}

test("sends picked options and written answers, leaving blanks out", () => {
  const onSubmit = setup();
  expect((screen.getByRole("button", { name: "Continue" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Families" }));
  expect(screen.getByRole("button", { name: "Families" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.change(screen.getByLabelText("What data?"), { target: { value: "   " } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(onSubmit).toHaveBeenCalledWith([{ questionId: "q1", answer: "Families" }]);
});

test("can skip every question", () => {
  const onSubmit = setup();
  fireEvent.click(screen.getByRole("button", { name: "Skip and build" }));
  expect(onSubmit).toHaveBeenCalledWith([]);
});

test("questions are pending only while the run waits for them", () => {
  const play = (events: AgentEvent[]) =>
    events.reduce((feed, event, index) => feedReducer(feed, { type: "message", message: envelope(index + 1, "r1", event) }), initialFeed("r1"));
  const asked: AgentEvent[] = [{ type: "run_started", prompt: "p" }, { type: "clarification_needed", questions }];
  expect(pendingQuestions(play(asked))).toEqual({ eventId: 2, questions });
  expect(pendingQuestions(play([...asked, { type: "run_resumed", answers: [] }]))).toBeNull();
  expect(pendingQuestions(play([...asked, { type: "run_stopped" }]))).toBeNull();
});
