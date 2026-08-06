import { cors } from "@elysiajs/cors";
import { createLogger, type Logger } from "@crafter/shared";
import { Elysia } from "elysia";
import { errorHandler } from "./http/errors";

export type AppOptions = { webOrigin: string; logger?: Logger; version?: string };

export function createApp(options: AppOptions) {
  const logger = options.logger ?? createLogger("api");
  return new Elysia()
    .use(errorHandler(logger))
    .use(cors({ origin: options.webOrigin, credentials: true, methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"] }))
    .get("/health", () => ({ ok: true, version: options.version ?? "dev" }));
}

export type App = ReturnType<typeof createApp>;
