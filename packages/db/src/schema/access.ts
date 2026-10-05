import { integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./common";
import { users } from "./users";

export const accessTier = pgEnum("access_tier", ["member", "guest", "trial"]);

export const guestLinks = pgTable("guest_links", {
  id: uuid().primaryKey().defaultRandom(),
  tokenHash: text().notNull().unique(),
  label: text().notNull(),
  stepLimit: integer().notNull(),
  accessHours: integer().notNull(),
  maxUses: integer().notNull(),
  uses: integer().notNull().default(0),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

export const invites = pgTable("invites", {
  email: text().primaryKey(),
  tier: accessTier().notNull().default("member"),
  stepLimit: integer().notNull(),
  accessUntil: timestamp({ withTimezone: true }),
  guestLinkId: uuid().references(() => guestLinks.id, { onDelete: "set null" }),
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

export const userKeys = pgTable("user_keys", {
  userId: text()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  sealedKey: text().notNull(),
  hint: text().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export type GuestLink = typeof guestLinks.$inferSelect;
export type Invite = typeof invites.$inferSelect;
export type AccessGrant = typeof accessGrants.$inferSelect;
export type AccessTier = (typeof accessTier.enumValues)[number];
