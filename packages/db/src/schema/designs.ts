import { index, integer, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./common";
import { runs } from "./runs";

export const designVariants = pgTable(
  "design_variants",
  {
    id: uuid().primaryKey().defaultRandom(),
    runId: uuid()
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    position: integer().notNull(),
    title: text().notNull(),
    html: text().notNull(),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.runId, table.position)],
);

export type DesignVariant = typeof designVariants.$inferSelect;
