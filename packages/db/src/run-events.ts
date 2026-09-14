import { applyEvent, isTerminal, type AgentEvent, type RunStatus } from "@crafter/shared";
import { eq, max } from "drizzle-orm";
import type { Database } from "./client";
import { replaceTodos, updateTodo } from "./repositories/todos";
import { events, messages, runs, type NewRun } from "./schema";

export type AppendResult = { accepted: true; id: number; at: Date; status: RunStatus } | { accepted: false; status: RunStatus | null };

function runChanges(event: AgentEvent, before: RunStatus, after: RunStatus): Partial<NewRun> {
  const changes: Partial<NewRun> = before === after ? {} : { status: after };
  if (isTerminal(after)) changes.finishedAt = new Date();
  if (event.type === "run_completed") changes.summary = event.summary;
  if (event.type === "run_failed") changes.error = event.error;
  if (event.type === "round_completed") changes.rounds = event.round + 1;
  return changes;
}

export function appendRunEvent(db: Database, runId: string, event: AgentEvent): Promise<AppendResult> {
  return db.transaction(async (tx): Promise<AppendResult> => {
    const [run] = await tx.select({ status: runs.status, projectId: runs.projectId }).from(runs).where(eq(runs.id, runId)).for("update");
    if (!run) return { accepted: false, status: null };
    const { accepted, status } = applyEvent(run.status, event);
    if (!accepted) return { accepted, status };
    const [last] = await tx.select({ seq: max(events.seq) }).from(events).where(eq(events.runId, runId));
    const id = (last?.seq ?? 0) + 1;
    const [row] = await tx.insert(events).values({ runId, seq: id, type: event.type, payload: event }).returning({ at: events.createdAt });
    const changes = runChanges(event, run.status, status);
    if (Object.keys(changes).length > 0) await tx.update(runs).set(changes).where(eq(runs.id, runId));
    if (event.type === "todo_planned") await replaceTodos(tx, runId, event.todos);
    if (event.type === "todo_updated") await updateTodo(tx, runId, event);
    if (event.type === "run_completed") {
      await tx.insert(messages).values({ projectId: run.projectId, runId, role: "assistant", content: event.summary });
    }
    return { accepted, id, at: row!.at, status };
  });
}
