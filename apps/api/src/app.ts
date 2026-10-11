import { cors } from "@elysiajs/cors";
import type { AccessService, Admins, GuestLinks, KeyVault } from "@crafter/access";
import type { PublicationRepository, SnapshotRepository, UsageRepository } from "@crafter/db";
import type { HttpObservation } from "@crafter/observability";
import type { ProjectLock, RateLimiter, RunControl } from "@crafter/queue";
import { createLogger, type Logger, type PublishQueue, type RunQueue } from "@crafter/shared";
import { Elysia } from "elysia";
import { accessRoutes } from "./access/routes";
import { adminRoutes } from "./admin/routes";
import { sessionGuard, type SessionResolver } from "./auth/guard";
import type { Announce } from "./events/announce";
import type { EventBus } from "./events/bus";
import type { EventRepository } from "./events/repository";
import { historyRoutes } from "./history/routes";
import { errorHandler } from "./http/errors";
import { rateLimit } from "./http/rate-limit";
import { requestLog } from "./http/request-log";
import type { ProjectRepository } from "./projects/repository";
import { projectRoutes } from "./projects/routes";
import { publishRoutes } from "./publish/routes";
import type { RunRepository } from "./runs/repository";
import { runRoutes } from "./runs/routes";
import type { SettingsRepository } from "./settings/repository";
import { checkAnthropicKey, keyRoutes, type KeyCheck } from "./settings/key-routes";
import { settingsRoutes } from "./settings/routes";
import { noWorkspaces, type WorkspaceGateway } from "./workspace/gateway";
import { previewRoutes } from "./workspace/preview-routes";
import { workspaceRoutes } from "./workspace/routes";

export type AppOptions = {
  webOrigin: string;
  resolveSession: SessionResolver;
  projects: ProjectRepository;
  runs: RunRepository;
  queue: RunQueue;
  lock: ProjectLock;
  control: RunControl;
  announce: Announce;
  bus: EventBus;
  events: EventRepository;
  settings: SettingsRepository;
  snapshots: SnapshotRepository;
  access: AccessService;
  guestLinks: GuestLinks;
  admins: Admins;
  usage: UsageRepository;
  vault: KeyVault;
  checkKey?: KeyCheck;
  publications: PublicationRepository;
  publishQueue: PublishQueue;
  workspaces?: WorkspaceGateway;
  authHandler?: (request: Request) => Promise<Response>;
  limiter?: RateLimiter;
  proxyHops?: number;
  logger?: Logger;
  observeRequest?: (seen: HttpObservation) => void;
  version?: string;
};

export function createApp(options: AppOptions) {
  const logger = options.logger ?? createLogger("api");
  const authHandler = options.authHandler;
  const workspaces = options.workspaces ?? noWorkspaces;
  const app = new Elysia()
    .use(requestLog(logger, options.observeRequest))
    .use(errorHandler(logger))
    .use(cors({ origin: options.webOrigin, credentials: true, methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"] }))
    .get("/health", () => ({ ok: true, version: options.version ?? "dev" }));
  if (options.limiter) app.use(rateLimit({ limiter: options.limiter, logger, proxyHops: options.proxyHops ?? 0 }));
  if (authHandler) app.all("/api/auth/*", ({ request }) => authHandler(request));
  return app
    .use(projectRoutes(options))
    .use(runRoutes({ ...options, logger }))
    .use(historyRoutes({ ...options, logger }))
    .use(publishRoutes({ ...options, logger }))
    .use(workspaceRoutes({ ...options, workspaces }))
    .use(previewRoutes({ ...options, workspaces }))
    .use(settingsRoutes(options))
    .use(keyRoutes({ ...options, checkKey: options.checkKey ?? checkAnthropicKey }))
    .use(accessRoutes(options))
    .use(adminRoutes(options))
    .use(sessionGuard(options.resolveSession))
    .get("/me", async ({ user }) => ({ user, isAdmin: await options.admins.isAdmin(user.id) }));
}

export type App = ReturnType<typeof createApp>;
