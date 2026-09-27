import { isPaused, isTerminal, type AgentEventType, type AgentRole, type RunStatus } from "@crafter/shared/client";
import type { RunFeed } from "@/features/run/events-reducer";
import { planOf } from "./plan";

export type StepState = "done" | "active" | "todo" | "stopped";

export type PipelineStep = { id: string; label: string; state: StepState };

export type ActiveAgent = { task: string; role: AgentRole; title: string };

const PAUSES: { type: AgentEventType; status: RunStatus; id: string; label: string }[] = [
  { type: "clarification_needed", status: "CLARIFICATION_NEEDED", id: "questions", label: "Questions" },
  { type: "ui_preference_needed", status: "AWAITING_UI_PREFERENCE", id: "style", label: "Style" },
  { type: "select_design", status: "AWAITING_DESIGN_SELECTION", id: "design", label: "Design" },
];

const SETTLED = new Set(["DONE", "FAILED", "SKIPPED"]);

export function pipelineOf(feed: RunFeed): PipelineStep[] {
  const seen = new Set(feed.events.map(({ event }) => event.type));
  const items = planOf(feed);
  if (items.length === 0 && !seen.has("ui_preference_needed") && !seen.has("select_design")) return [];

  const settled = items.filter(({ status }) => SETTLED.has(status)).length;
  const planned = items.length > 0;
  const built = planned && settled === items.length;
  const finished = feed.status === "COMPLETED";
  const states: [string, string, boolean][] = [
    ...PAUSES.filter(({ type }) => seen.has(type)).map(({ id, label, status }): [string, string, boolean] => [id, label, feed.status !== status]),
    ["plan", "Plan", planned],
    ["build", planned ? `Build ${settled}/${items.length}` : "Build", built],
    ["review", "Review", finished],
  ];
  const current = states.findIndex(([, , done]) => !done);
  const ended = isTerminal(feed.status) && !finished;
  return states.map(([id, label, done], index) => {
    if (done) return { id, label, state: "done" };
    if (index !== current) return { id, label, state: "todo" };
    return { id, label, state: ended ? "stopped" : "active" };
  });
}

export function activeAgents(feed: RunFeed): ActiveAgent[] {
  if (isTerminal(feed.status) || isPaused(feed.status)) return [];
  const working = new Map<string, ActiveAgent>();
  for (const { event } of feed.events) {
    const task = event.task ?? "";
    if (event.type === "run_resumed") working.clear();
    if (event.type === "agent_started") working.set(task, { task, role: event.role, title: event.title });
    if (event.type === "agent_finished" || (event.type === "todo_updated" && event.status !== "RUNNING")) {
      working.delete(event.type === "todo_updated" ? event.key : task);
    }
  }
  return [...working.values()];
}
