import { users, type Database } from "@crafter/db";
import { eq, sql } from "drizzle-orm";
import { cleanEmail } from "./policy";

export function createAdmins(db: Database) {
  return {
    async isAdmin(userId: string): Promise<boolean> {
      const [user] = await db.select({ isAdmin: users.isAdmin }).from(users).where(eq(users.id, userId));
      return user?.isAdmin ?? false;
    },

    async set(address: string, isAdmin: boolean): Promise<boolean> {
      const matches = eq(sql`lower(${users.email})`, cleanEmail(address));
      return (await db.update(users).set({ isAdmin }).where(matches).returning({ id: users.id })).length > 0;
    },
  };
}

export type Admins = ReturnType<typeof createAdmins>;
