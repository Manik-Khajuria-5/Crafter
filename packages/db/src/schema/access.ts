import { integer, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./common";
import { users } from "./users";

export const accessTier = pgEnum("access_tier", ["member", "guest", "trial"]);

export const invites = pgTable("invites", {
  email: text().primaryKey(),
  tier: accessTier().notNull().default("member"),
  stepLimit: integer().notNull(),
  accessUntil: timestamp({ withTimezone: true }),
  createdAt: createdAt(),
});

export const accessGrants = pgTable("access_grants", {
  userId: text()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  tier: accessTier().notNull(),
  stepLimit: integer().notNull(),
  stepsUsed: integer().notNull().default(0),
  expiresAt: timestamp({ withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export type Invite = typeof invites.$inferSelect;
export type AccessGrant = typeof accessGrants.$inferSelect;
export type AccessTier = (typeof accessTier.enumValues)[number];
