import { SQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Schema = typeof schema;
export type Database = PgDatabase<PgQueryResultHKT, Schema>;

export type DbHandle = {
  db: Database;
  close: () => Promise<void>;
};

export function createDb(url: string, options: { max?: number } = {}): DbHandle {
  const client = new SQL({ url, max: options.max ?? 10 });
  const db = drizzle({ client, schema, casing: "snake_case" });
  return { db, close: () => client.close() };
}
