import { cors } from "@elysiajs/cors";
import { createLogger, type Logger } from "@crafter/shared";
import { Elysia } from "elysia";
import { sessionGuard, type SessionResolver } from "./auth/guard";
import { errorHandler } from "./http/errors";
import type { ProjectRepository } from "./projects/repository";
import { projectRoutes } from "./projects/routes";

export type AppOptions = {
  webOrigin: string;
  resolveSession: SessionResolver;
  projects: ProjectRepository;
  authHandler?: (request: Request) => Promise<Response>;
  logger?: Logger;
  version?: string;
};

export function createApp(options: AppOptions) {
  const logger = options.logger ?? createLogger("api");
  const authHandler = options.authHandler;
  const app = new Elysia()
    .use(errorHandler(logger))
    .use(cors({ origin: options.webOrigin, credentials: true, methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"] }))
    .get("/health", () => ({ ok: true, version: options.version ?? "dev" }));
  if (authHandler) app.all("/api/auth/*", ({ request }) => authHandler(request));
  return app
    .use(projectRoutes({ projects: options.projects, resolveSession: options.resolveSession }))
    .use(sessionGuard(options.resolveSession))
    .get("/me", ({ user }) => ({ user }));
}

export type App = ReturnType<typeof createApp>;
