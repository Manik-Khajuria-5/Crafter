import type { AgentEventOf, PlannedTodo } from "@crafter/shared";
import { and, asc, eq } from "drizzle-orm";
import type { Database } from "../client";
import { todos, type Todo } from "../schema";

type Writer = Pick<Database, "insert" | "update" | "delete">;

export async function replaceTodos(db: Writer, runId: string, planned: PlannedTodo[]): Promise<void> {
  await db.delete(todos).where(eq(todos.runId, runId));
  if (planned.length > 0) await db.insert(todos).values(planned.map((todo, position) => ({ ...todo, runId, position })));
}

export async function updateTodo(db: Writer, runId: string, { key, status, summary }: AgentEventOf<"todo_updated">): Promise<void> {
  await db
    .update(todos)
    .set({ status, ...(summary === undefined ? {} : { summary }) })
    .where(and(eq(todos.runId, runId), eq(todos.key, key)));
}

export function listTodos(db: Database, runId: string): Promise<Todo[]> {
  return db.select().from(todos).where(eq(todos.runId, runId)).orderBy(asc(todos.position));
}
