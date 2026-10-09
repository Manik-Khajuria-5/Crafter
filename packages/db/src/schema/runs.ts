import { index, integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./common";
import { projects } from "./projects";

export const runStatus = pgEnum("run_status", [
  "IN_PROGRESS",
  "CLARIFICATION_NEEDED",
  "AWAITING_DESIGN_SELECTION",
  "AWAITING_UI_PREFERENCE",
  "COMPLETED",
  "FAILED",
  "STOPPED",
]);

export const runs = pgTable(
  "runs",
  {
    id: uuid().primaryKey().defaultRandom(),
    projectId: uuid()
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    status: runStatus().notNull().default("IN_PROGRESS"),
    prompt: text().notNull(),
    summary: text(),
    error: text(),
    rounds: integer().notNull().default(0),
    finishedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index().on(table.projectId, table.createdAt), index().on(table.createdAt)],
);

export type Run = typeof runs.$inferSelect;
export type NewRun = typeof runs.$inferInsert;
export type RunStatusValue = (typeof runStatus.enumValues)[number];
