import { index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./common";
import { projects } from "./projects";
import { runs } from "./runs";

export const snapshotStatus = pgEnum("snapshot_status", ["PENDING", "UPLOADED", "FAILED"]);

export const snapshots = pgTable(
  "snapshots",
  {
    id: uuid().primaryKey().defaultRandom(),
    projectId: uuid()
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    runId: uuid().references(() => runs.id, { onDelete: "set null" }),
    round: integer().notNull(),
    summary: text().notNull().default(""),
    filesChanged: integer().notNull().default(0),
    commitSha: text().notNull(),
    objectKey: text().notNull(),
    status: snapshotStatus().notNull().default("PENDING"),
    bytes: integer(),
    uploadedAt: timestamp({ withTimezone: true }),
    prunedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex().on(table.projectId, table.commitSha),
    index().on(table.projectId, table.createdAt),
  ],
);

export type Snapshot = typeof snapshots.$inferSelect;
export type NewSnapshot = typeof snapshots.$inferInsert;
