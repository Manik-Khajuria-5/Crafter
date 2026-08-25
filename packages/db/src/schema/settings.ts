import { pgTable, text } from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./common";
import { users } from "./users";

export const userSettings = pgTable("user_settings", {
  userId: text()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  preferredModel: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export type UserSettings = typeof userSettings.$inferSelect;
