import { accessEnvShape } from "@crafter/access";
import { commonEnv, loadEnv } from "@crafter/shared";
import { z } from "zod";

export const apiEnvShape = {
  ...commonEnv,
  ...accessEnvShape,
  APP_VERSION: z.string().min(1).default("dev"),
  PORT: z.coerce.number().int().positive().default(3001),
  METRICS_PORT: z.coerce.number().int().positive().default(9464),
  TRUSTED_PROXY_HOPS: z.coerce.number().int().nonnegative().default(0),
  WEB_ORIGIN: z.url().default("http://localhost:5173"),
  API_URL: z.url().default("http://localhost:3001"),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  KEY_ENCRYPTION_KEY: z.string().optional(),
  E2B_API_KEY: z.string().optional(),
};

export const loadApiEnv = (source: Record<string, string | undefined> = process.env) => loadEnv(apiEnvShape, source);

export type ApiEnv = ReturnType<typeof loadApiEnv>;
