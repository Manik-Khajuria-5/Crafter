import { index, pgEnum, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./common";
import { projects } from "./projects";
import { runs } from "./runs";

export const messageRole = pgEnum("message_role", ["user", "assistant"]);

export const messages = pgTable(
  "messages",
  {
    id: uuid().primaryKey().defaultRandom(),
    projectId: uuid()
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    runId: uuid().references(() => runs.id, { onDelete: "set null" }),
    role: messageRole().notNull(),
    content: text().notNull(),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.projectId, table.createdAt)],
);

export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
