import type { AgentEvent, AgentEventType } from "./events";

export const RUN_STATUSES = [
  "IN_PROGRESS",
  "CLARIFICATION_NEEDED",
  "AWAITING_DESIGN_SELECTION",
  "AWAITING_UI_PREFERENCE",
  "COMPLETED",
  "FAILED",
  "STOPPED",
] as const;

export type RunStatus = (typeof RUN_STATUSES)[number];

export const TERMINAL_STATUSES: ReadonlySet<RunStatus> = new Set(["COMPLETED", "FAILED", "STOPPED"]);

export const PAUSED_STATUSES: ReadonlySet<RunStatus> = new Set([
  "CLARIFICATION_NEEDED",
  "AWAITING_DESIGN_SELECTION",
  "AWAITING_UI_PREFERENCE",
]);

export const STATUS_FOR_EVENT: Partial<Record<AgentEventType, RunStatus>> = {
  run_started: "IN_PROGRESS",
  clarification_needed: "CLARIFICATION_NEEDED",
  select_design: "AWAITING_DESIGN_SELECTION",
  ui_preference_needed: "AWAITING_UI_PREFERENCE",
  run_completed: "COMPLETED",
  run_failed: "FAILED",
  run_stopped: "STOPPED",
};

export function isTerminal(status: RunStatus): boolean {
  return TERMINAL_STATUSES.has(status);
}

export function isPaused(status: RunStatus): boolean {
  return PAUSED_STATUSES.has(status);
}

export function statusForEvent(event: AgentEvent): RunStatus | undefined {
  return STATUS_FOR_EVENT[event.type];
}

export function foldStatus(events: Iterable<AgentEvent>, initial: RunStatus = "IN_PROGRESS"): RunStatus {
  let status = initial;
  for (const event of events) {
    if (isTerminal(status)) break;
    status = statusForEvent(event) ?? status;
  }
  return status;
}
