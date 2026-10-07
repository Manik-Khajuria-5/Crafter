import { accessEnvShape, accessPolicyFrom, createAccessService, createGuestLinks } from "@crafter/access";
import { createDb } from "@crafter/db";
import { loadEnv } from "@crafter/shared";
import { z } from "zod";
import { ACCESS_USAGE, runAccessCommand } from "./access-commands";
import { UsageError } from "./args";

const env = loadEnv({ ...accessEnvShape, DATABASE_URL: z.string().min(1), WEB_ORIGIN: z.url().default("http://localhost:5173") });
const database = createDb(env.DATABASE_URL, { max: 1 });
try {
  const access = createAccessService(database.db, accessPolicyFrom(env));
  const lines = await runAccessCommand(Bun.argv.slice(2), { db: database.db, access, links: createGuestLinks(database.db), webOrigin: env.WEB_ORIGIN });
  console.log(lines.join("\n"));
} catch (error) {
  if (!(error instanceof UsageError)) throw error;
  console.error(`${error.message}\n\n${ACCESS_USAGE}`);
  process.exitCode = 2;
} finally {
  await database.close();
}
