import { index, pgEnum, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./common";
import { runs } from "./runs";

export const agentRole = pgEnum("agent_role", ["coder", "uiExpert", "tester", "debugger", "researcher"]);

export const todoStatus = pgEnum("todo_status", ["PENDING", "RUNNING", "DONE", "FAILED", "SKIPPED"]);

export const todos = pgTable(
  "todos",
  {
    id: uuid().primaryKey().defaultRandom(),
    runId: uuid()
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    key: text().notNull(),
    title: text().notNull(),
    detail: text().notNull().default(""),
    role: agentRole().notNull(),
    status: todoStatus().notNull().default("PENDING"),
    dependsOn: text().array().notNull().default([]),
    files: text().array().notNull().default([]),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [uniqueIndex().on(table.runId, table.key), index().on(table.runId, table.status)],
);

export type Todo = typeof todos.$inferSelect;
export type NewTodo = typeof todos.$inferInsert;
