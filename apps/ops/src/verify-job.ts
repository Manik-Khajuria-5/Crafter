import { createLogger } from "@crafter/shared";
import { storageFromEnv } from "@crafter/storage";
import { verifyEnv } from "./env";
import { restoreInto, verifyNewest, waitForPostgres } from "./verify";

const env = verifyEnv();
const logger = createLogger("verify-backup");

await waitForPostgres(env.SCRATCH_DATABASE_URL);
const { key, rows } = await verifyNewest(storageFromEnv(env), restoreInto(env.SCRATCH_DATABASE_URL), env.BACKUP_MAX_AGE_HOURS);
logger.info({ key, rows }, "the newest backup restores correctly");
