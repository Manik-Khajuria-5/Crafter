import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { DbHandle } from "./client";
import { migrationsFolder } from "./migrate";
import * as schema from "./schema";

export async function createTestDb(): Promise<DbHandle> {
  const client = new PGlite();
  const db = drizzle({ client, schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder });
  return { db, ping: async () => void (await client.query("select 1")), close: () => client.close() };
}
