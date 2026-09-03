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
  run_resumed: "IN_PROGRESS",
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

const FROM_PAUSE: readonly RunStatus[] = ["IN_PROGRESS", "FAILED", "STOPPED"];

export const RUN_TRANSITIONS: Record<RunStatus, readonly RunStatus[]> = {
  IN_PROGRESS: RUN_STATUSES,
  CLARIFICATION_NEEDED: FROM_PAUSE,
  AWAITING_DESIGN_SELECTION: FROM_PAUSE,
  AWAITING_UI_PREFERENCE: FROM_PAUSE,
  COMPLETED: [],
  FAILED: [],
  STOPPED: [],
};

export function canTransition(from: RunStatus, to: RunStatus): boolean {
  return RUN_TRANSITIONS[from].includes(to);
}

export type Transition = { accepted: boolean; status: RunStatus };

export function applyEvent(status: RunStatus, event: AgentEvent): Transition {
  if (isTerminal(status)) return { accepted: false, status };
  const next = statusForEvent(event);
  if (next === undefined) return { accepted: true, status };
  return canTransition(status, next) ? { accepted: true, status: next } : { accepted: false, status };
}

export function foldStatus(events: Iterable<AgentEvent>, initial: RunStatus = "IN_PROGRESS"): RunStatus {
  let status = initial;
  for (const event of events) status = applyEvent(status, event).status;
  return status;
}
