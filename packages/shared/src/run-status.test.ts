import { describe, expect, test } from "bun:test";
import type { AgentEvent } from "./events";
import { RUN_STATUSES, STATUS_FOR_EVENT, applyEvent, canTransition, foldStatus, isPaused, isTerminal } from "./run-status";

describe("run status", () => {
  test("every mapped status is a known status", () => {
    for (const status of Object.values(STATUS_FOR_EVENT)) {
      expect(RUN_STATUSES).toContain(status);
    }
  });

  test("terminal and paused sets do not overlap", () => {
    for (const status of RUN_STATUSES) {
      expect(isTerminal(status) && isPaused(status)).toBe(false);
    }
  });

  test("folds a paused then resumed run to completion", () => {
    const events: AgentEvent[] = [
      { type: "run_started", prompt: "p" },
      { type: "clarification_needed", questions: [{ id: "q1", question: "Dark mode?" }] },
      { type: "run_resumed", answers: [{ questionId: "q1", question: "Dark mode?", answer: "Yes" }] },
      { type: "assistant_text", text: "done" },
      { type: "run_completed", summary: "built it" },
    ];
    expect(foldStatus(events)).toBe("COMPLETED");
    expect(foldStatus(events.slice(0, 2))).toBe("CLARIFICATION_NEEDED");
  });

  test("ignores events after a terminal status", () => {
    const events: AgentEvent[] = [
      { type: "run_failed", error: "boom" },
      { type: "run_started", prompt: "p" },
    ];
    expect(foldStatus(events)).toBe("FAILED");
  });
});

describe("transitions", () => {
  test("finished runs accept nothing", () => {
    for (const from of RUN_STATUSES.filter(isTerminal)) {
      for (const to of RUN_STATUSES) expect(canTransition(from, to)).toBe(false);
      expect(applyEvent(from, { type: "assistant_text", text: "late" })).toEqual({ accepted: false, status: from });
    }
  });

  test("paused runs can only resume, fail or stop", () => {
    for (const from of RUN_STATUSES.filter(isPaused)) {
      expect(RUN_STATUSES.filter((to) => canTransition(from, to))).toEqual(["IN_PROGRESS", "FAILED", "STOPPED"]);
      expect(applyEvent(from, { type: "run_completed", summary: "skipped ahead" })).toEqual({ accepted: false, status: from });
      expect(applyEvent(from, { type: "run_resumed" })).toEqual({ accepted: true, status: "IN_PROGRESS" });
    }
  });

  test("ordinary events keep the status of a live run", () => {
    expect(applyEvent("IN_PROGRESS", { type: "round_completed", round: 0 })).toEqual({ accepted: true, status: "IN_PROGRESS" });
  });
});
