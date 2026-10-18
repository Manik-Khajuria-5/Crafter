import { createLogger } from "@crafter/shared";
import { storageFromEnv } from "@crafter/storage";
import { backUp, pruneBackups } from "./backup";
import { backupEnv } from "./env";

const env = backupEnv();
const logger = createLogger("backup");
const objects = storageFromEnv(env);

const { key, bytes, tables } = await backUp(env.DATABASE_URL, objects);
const pruned = await pruneBackups(objects, env.BACKUP_KEEP_DAYS);
logger.info({ key, bytes, tables: Object.keys(tables).length, pruned: pruned.length }, "backup finished");
