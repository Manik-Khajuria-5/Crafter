import { loadEnv } from "@crafter/shared";
import { storageEnvShape } from "@crafter/storage";
import { z } from "zod";

export const backupEnv = () => loadEnv({ ...storageEnvShape, DATABASE_URL: z.string().min(1), BACKUP_KEEP_DAYS: z.coerce.number().int().positive().default(30) });

export const verifyEnv = () => loadEnv({ ...storageEnvShape, SCRATCH_DATABASE_URL: z.string().min(1), BACKUP_MAX_AGE_HOURS: z.coerce.number().positive().default(30) });
