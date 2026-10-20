import { accessPolicyFrom, createAccessService, createAdmins, createGuestLinks, createKeyVault } from "@crafter/access";
import { createDb, createPublicationRepository, createSnapshotRepository, createUsageRepository } from "@crafter/db";
import { createHttpMetrics, createRegistry, startOpsServer, watchGauge } from "@crafter/observability";
import { RedisProjectLock, RedisRateLimiter, RedisRunControl, createPublishQueue, createRedis, createRunQueue } from "@crafter/queue";
import { createLogger } from "@crafter/shared";
import { createApp } from "./app";
import { authSessionResolver, createAuth } from "./auth/auth";
import { loadApiEnv } from "./env";
import { createAnnouncer } from "./events/announce";
import { RedisEventBus } from "./events/bus";
import { createEventRepository } from "./events/repository";
import { createProjectRepository } from "./projects/repository";
import { createRunRepository } from "./runs/repository";
import { createSettingsRepository } from "./settings/repository";
import { E2BWorkspaces } from "./workspace/e2b";

const env = loadApiEnv();
const logger = createLogger("api");
const database = createDb(env.DATABASE_URL);
const redis = createRedis(env.REDIS_URL);
const runQueue = createRunQueue(redis);
const publishQueue = createPublishQueue(redis);
const subscriber = createRedis(env.REDIS_URL);
const bus = new RedisEventBus(subscriber, redis);
const google =
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } : undefined;
const access = createAccessService(database.db, accessPolicyFrom(env));
const auth = createAuth({
  db: database.db,
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.API_URL,
  webOrigin: env.WEB_ORIGIN,
  canJoin: access.canJoin,
  ...(google ? { google } : {}),
});
const metrics = createRegistry("api");
watchGauge(metrics, "crafter_sse_connections", "Open event streams", () => bus.listenerCount);
const app = createApp({
  observeRequest: createHttpMetrics(metrics),
  version: env.APP_VERSION,
  webOrigin: env.WEB_ORIGIN,
  logger,
  resolveSession: authSessionResolver(auth),
  authHandler: auth.handler,
  projects: createProjectRepository(database.db),
  runs: createRunRepository(database.db),
  queue: runQueue.producer,
  limiter: new RedisRateLimiter(redis),
  proxyHops: env.TRUSTED_PROXY_HOPS,
  lock: new RedisProjectLock(redis),
  control: new RedisRunControl(redis, createRedis(env.REDIS_URL)),
  bus,
  announce: createAnnouncer(database.db, bus),
  events: createEventRepository(database.db),
  settings: createSettingsRepository(database.db),
  snapshots: createSnapshotRepository(database.db),
  access,
  vault: createKeyVault(database.db, env.KEY_ENCRYPTION_KEY),
  admins: createAdmins(database.db),
  usage: createUsageRepository(database.db),
  guestLinks: createGuestLinks(database.db),
  publications: createPublicationRepository(database.db),
  publishQueue: publishQueue.producer,
  ...(env.E2B_API_KEY ? { workspaces: new E2BWorkspaces(env.E2B_API_KEY) } : {}),
}).listen(env.PORT);
const ops = startOpsServer(env.METRICS_PORT, { registry: metrics, checks: { postgres: () => database.ping(), redis: () => redis.ping() } });
logger.info({ port: env.PORT }, "api listening");

const shutdown = async () => {
  await ops.stop();
  await app.stop(true);
  await runQueue.close();
  await publishQueue.close();
  redis.disconnect();
  subscriber.disconnect();
  await database.close();
  process.exit(0);
};
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
