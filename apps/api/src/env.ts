import { commonEnv, loadEnv } from "@crafter/shared";
import { z } from "zod";

export const apiEnvShape = {
  ...commonEnv,
  PORT: z.coerce.number().int().positive().default(3001),
  WEB_ORIGIN: z.url().default("http://localhost:5173"),
  API_URL: z.url().default("http://localhost:3001"),
};

export const loadApiEnv = (source: Record<string, string | undefined> = process.env) => loadEnv(apiEnvShape, source);

export type ApiEnv = ReturnType<typeof loadApiEnv>;
