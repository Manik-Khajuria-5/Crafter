import { describe, expect, test } from "bun:test";
import type { AgentEvent } from "./events";
import { RUN_STATUSES, STATUS_FOR_EVENT, foldStatus, isPaused, isTerminal } from "./run-status";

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
      { type: "run_started", prompt: "p" },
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
