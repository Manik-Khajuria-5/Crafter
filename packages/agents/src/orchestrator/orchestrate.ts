import type { PlannedTodo, TodoStatus } from "@crafter/shared";
import type { EventSink } from "../agent/loop";
import type { Sandbox } from "../sandbox/types";
import { topoLevels } from "./dag";

export type TaskOutcome = { ok: boolean; summary: string };

export type TaskState = { status: TodoStatus; summary: string };

export type TaskRunner = (todo: PlannedTodo, sandbox?: Sandbox) => Promise<TaskOutcome>;

export type TaskContext = { background: string; sandbox?: Sandbox };

export type LevelStrategy = (todos: PlannedTodo[], run: TaskRunner) => Promise<Map<string, TaskOutcome>>;

export type FinishedLevel = { todos: PlannedTodo[]; states: ReadonlyMap<string, TaskState>; isLast: boolean };

export type OrchestrateOptions = {
  onEvent: EventSink;
  runTask: (todo: PlannedTodo, context: TaskContext) => Promise<TaskOutcome>;
  strategy?: LevelStrategy;
  afterLevel?: (level: FinishedLevel) => Promise<boolean>;
  finished?: ReadonlyMap<string, TaskState>;
  signal?: AbortSignal;
};

export type OrchestrationResult = { states: Map<string, TaskState>; completed: boolean };

export const BLOCKED = "skipped because a todo it depends on did not finish";
export const HALTED = "skipped because the run ended early";

export const sequentially: LevelStrategy = async (todos, run) => {
  const outcomes = new Map<string, TaskOutcome>();
  for (const todo of todos) outcomes.set(todo.key, await run(todo));
  return outcomes;
};

export function backgroundFor(todo: PlannedTodo, states: ReadonlyMap<string, TaskState>): string {
  return todo.dependsOn
    .flatMap((key) => {
      const summary = states.get(key)?.summary;
      return summary ? [`Result of "${key}":\n${summary}`] : [];
    })
    .join("\n\n");
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export async function orchestrate(todos: PlannedTodo[], options: OrchestrateOptions): Promise<OrchestrationResult> {
  const { onEvent, runTask, signal, strategy = sequentially } = options;
  const states = new Map(options.finished ?? []);
  const levels = topoLevels(todos);
  const isDone = (key: string) => states.get(key)?.status === "DONE";

  const settle = async (key: string, status: TodoStatus, summary: string) => {
    states.set(key, { status, summary });
    await onEvent({ type: "todo_updated", key, status, summary });
  };

  const run: TaskRunner = async (todo, sandbox) => {
    await onEvent({ type: "todo_updated", key: todo.key, status: "RUNNING" });
    try {
      return await runTask(todo, { background: backgroundFor(todo, states), ...(sandbox ? { sandbox } : {}) });
    } catch (error) {
      return { ok: false, summary: messageOf(error) };
    }
  };

  for (const [index, level] of levels.entries()) {
    const open = level.filter(({ key }) => !isDone(key));
    if (open.length === 0) continue;
    const blocked = open.filter(({ dependsOn }) => !dependsOn.every(isDone));
    for (const { key } of blocked) await settle(key, "SKIPPED", BLOCKED);
    const ready = open.filter((todo) => !blocked.includes(todo));
    const outcomes = ready.length > 0 && !signal?.aborted ? await strategy(ready, run) : new Map<string, TaskOutcome>();
    for (const { key } of ready) {
      const outcome = outcomes.get(key);
      if (signal?.aborted && !outcome?.ok) await settle(key, "SKIPPED", HALTED);
      else await settle(key, outcome?.ok ? "DONE" : "FAILED", outcome?.summary ?? "no result");
    }
    const isLast = index === levels.length - 1;
    const carryOn = !signal?.aborted && (ready.length === 0 || (await options.afterLevel?.({ todos: ready, states, isLast })) !== false);
    if (carryOn) continue;
    for (const { key } of levels.slice(index + 1).flat()) if (!isDone(key)) await settle(key, "SKIPPED", HALTED);
    return { states, completed: false };
  }
  return { states, completed: true };
}
