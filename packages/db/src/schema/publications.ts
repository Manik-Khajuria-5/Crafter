import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./common";
import { projects } from "./projects";

export const publicationAction = pgEnum("publication_action", ["publish", "unpublish"]);

export const publicationStatus = pgEnum("publication_status", ["PENDING", "SUCCEEDED", "FAILED"]);

export const publications = pgTable("publications", {
  projectId: uuid()
    .primaryKey()
    .references(() => projects.id, { onDelete: "cascade" }),
  slug: text().notNull().unique(),
  action: publicationAction().notNull(),
  status: publicationStatus().notNull().default("PENDING"),
  operationId: uuid().notNull(),
  error: text(),
  liveSlug: text(),
  url: text(),
  deploymentId: text(),
  publishedAt: timestamp({ withTimezone: true }),
  startedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export type Publication = typeof publications.$inferSelect;
export type PublicationAction = (typeof publicationAction.enumValues)[number];
