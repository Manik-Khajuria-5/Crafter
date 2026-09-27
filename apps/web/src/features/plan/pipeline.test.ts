import { envelope, type AgentEvent } from "@crafter/shared/client";
import { expect, test } from "bun:test";
import { feedReducer, initialFeed } from "@/features/run/events-reducer";
import { activeAgents, pipelineOf } from "./pipeline";

const todo = (key: string) => ({ key, title: key, detail: "", role: "coder" as const, dependsOn: [], files: [] });
const play = (events: AgentEvent[]) =>
  events.reduce((feed, event, index) => feedReducer(feed, { type: "message", message: envelope(index + 1, "r1", event) }), initialFeed("r1"));
const show = (events: AgentEvent[]) => pipelineOf(play(events)).map(({ label, state }) => `${label} ${state}`);

const style: AgentEvent = { type: "ui_preference_needed", questions: [{ id: "p1", question: "Dark?" }] };
const planned: AgentEvent = { type: "todo_planned", todos: [todo("a"), todo("b")] };
const settle = (key: string, status: "DONE" | "FAILED"): AgentEvent => ({ type: "todo_updated", key, status });

test("a simple run has no pipeline", () => {
  expect(show([{ type: "run_started", prompt: "p" }, { type: "round_completed", round: 0 }])).toEqual([]);
});

test("steps move from waiting to done", () => {
  expect(show([style])).toEqual(["Style active", "Plan todo", "Build todo", "Review todo"]);
  const building: AgentEvent[] = [style, { type: "run_resumed", answers: [] }, planned, settle("a", "DONE")];
  expect(show(building)).toEqual(["Style done", "Plan done", "Build 1/2 active", "Review todo"]);
  const built = [...building, settle("b", "FAILED")];
  expect(show(built).slice(2)).toEqual(["Build 2/2 done", "Review active"]);
  expect(show([...built, { type: "run_completed", summary: "ok" }]).at(-1)).toBe("Review done");
  expect(show([...built, { type: "run_failed", error: "x" }]).at(-1)).toBe("Review stopped");
});

test("lists only the agents at work right now", () => {
  const start = (task: string): AgentEvent => ({ type: "agent_started", role: "coder", title: task, task });
  const events = [planned, start("a"), start("b"), { type: "agent_finished", role: "coder", title: "a", ok: true, summary: "", task: "a" } as AgentEvent];
  expect(activeAgents(play(events)).map(({ task }) => task)).toEqual(["b"]);
  expect(activeAgents(play([...events, { type: "run_resumed" }]))).toEqual([]);
  expect(activeAgents(play([...events, { type: "run_stopped" }]))).toEqual([]);
});
