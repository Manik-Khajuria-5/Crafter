import { bigserial, integer, jsonb, pgTable, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./common";
import { messageRole } from "./messages";
import { runs } from "./runs";

export const contextMessages = pgTable(
  "context_messages",
  {
    id: bigserial({ mode: "number" }).primaryKey(),
    runId: uuid()
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    seq: integer().notNull(),
    role: messageRole().notNull(),
    content: jsonb().$type<unknown[]>().notNull(),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex().on(table.runId, table.seq)],
);

export type ContextMessage = typeof contextMessages.$inferSelect;
