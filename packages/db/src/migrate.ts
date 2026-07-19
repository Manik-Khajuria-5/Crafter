import { SQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { migrate } from "drizzle-orm/bun-sql/migrator";
import { z } from "zod";
import { createLogger, loadEnv } from "@crafter/shared";

export const migrationsFolder = new URL("../drizzle", import.meta.url).pathname;

export async function runMigrations(url: string): Promise<void> {
  const client = new SQL({ url, max: 1 });
  try {
    await migrate(drizzle({ client }), { migrationsFolder });
  } finally {
    await client.close();
  }
}

if (import.meta.main) {
  const log = createLogger("db-migrate");
  const env = loadEnv({ DATABASE_URL: z.string().min(1) });
  await runMigrations(env.DATABASE_URL);
  log.info("migrations applied");
}
