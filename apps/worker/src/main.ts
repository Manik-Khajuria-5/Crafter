import { accessEnvShape, accessPolicyFrom, createAccessService, createKeyVault } from "@crafter/access";
import { VercelHost } from "@crafter/deploy";
import { createDb, createPublicationRepository, createSnapshotRepository } from "@crafter/db";
import { Langfuse, createRegistry, createRunMetrics, startOpsServer, watchGauge } from "@crafter/observability";
import { RedisProjectLock, RedisRunControl, createRedis, createRunQueue, createSnapshotQueue } from "@crafter/queue";
import { commonEnv, createLogger, loadEnv, withLogContext } from "@crafter/shared";
import { storageEnvShape, storageFromEnv } from "@crafter/storage";
import { z } from "zod";
import { createEventSink } from "./event-sink";
import { PROJECT_BUSY, claimProjectLock } from "./lock";
import { startMaintenance } from "./maintenance";
import { createOwnerModels } from "./models";
import { processRun } from "./process-run";
import { createPublishWorker } from "./publish";
import { createSnapshotWorker, snapshotRounds } from "./snapshots";
import { purgeDeleted } from "./purge";
import { pruneSnapshots } from "./retention";
import { createRestorer } from "./restore";
import { createProjectStore, e2bSandboxes } from "./stores";
import { sweepSandboxes } from "./sweep";
import { createRunWorker } from "./worker";

const env = loadEnv({
  ...commonEnv,
  ...storageEnvShape,
  ...accessEnvShape,
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  E2B_API_KEY: z.string().min(1),
  E2B_TEMPLATE: z.string().min(1).default("crafter-react-dev"),
  KEY_ENCRYPTION_KEY: z.string().optional(),
  METRICS_PORT: z.coerce.number().int().positive().default(9465),
  LANGFUSE_PUBLIC_KEY: z.string().optional(),
  LANGFUSE_SECRET_KEY: z.string().optional(),
  LANGFUSE_BASE_URL: z.url().default("https://cloud.langfuse.com"),
  LANGFUSE_CAPTURE_CONTENT: z.stringbool().default(false),
  VERCEL_TOKEN: z.string().optional(),
  VERCEL_TEAM_ID: z.string().optional(),
  PUBLISH_DOMAIN: z.string().min(1).default("vercel.app"),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(4),
  SANDBOX_IDLE_MINUTES: z.coerce.number().positive().default(45),
  SNAPSHOTS_KEPT: z.coerce.number().int().positive().default(5),
  WORKER_SHUTDOWN_GRACE_MS: z.coerce.number().int().nonnegative().default(25_000),
});

const logger = createLogger("worker");
const database = createDb(env.DATABASE_URL);
const connection = createRedis(env.REDIS_URL);
const publisher = createRedis(env.REDIS_URL);
const subscriber = createRedis(env.REDIS_URL);
const modelsFor = createOwnerModels({ db: database.db, vault: createKeyVault(database.db, env.KEY_ENCRYPTION_KEY), access: createAccessService(database.db, accessPolicyFrom(env)) });
const projects = createProjectStore(database.db);
const sandboxes = e2bSandboxes(env.E2B_API_KEY, env.E2B_TEMPLATE);
const snapshots = createSnapshotRepository(database.db);
const objects = storageFromEnv(env);
const restore = createRestorer({ snapshots, objects, logger });
const snapshotQueue = createSnapshotQueue(connection);
const snapshotWorker = createSnapshotWorker({ connection, sandboxes, snapshots, objects, logger: logger.child({ queue: "snapshot" }) });
const lock = new RedisProjectLock(connection);
const langfuse =
  env.LANGFUSE_PUBLIC_KEY && env.LANGFUSE_SECRET_KEY
    ? new Langfuse({ publicKey: env.LANGFUSE_PUBLIC_KEY, secretKey: env.LANGFUSE_SECRET_KEY, baseUrl: env.LANGFUSE_BASE_URL, captureContent: env.LANGFUSE_CAPTURE_CONTENT, logger })
    : undefined;
const host = env.VERCEL_TOKEN
  ? new VercelHost({ token: env.VERCEL_TOKEN, domain: env.PUBLISH_DOMAIN, ...(env.VERCEL_TEAM_ID ? { teamId: env.VERCEL_TEAM_ID } : {}) })
  : undefined;
const publishWorker = createPublishWorker({ connection, projects, sandboxes, restore, lock, host, publications: createPublicationRepository(database.db), logger: logger.child({ queue: "publish" }) });
const idleMs = env.SANDBOX_IDLE_MINUTES * 60_000;
const stopMaintenance = await startMaintenance({
  connection,
  logger,
  tasks: {
    "sweep-sandboxes": { everyMs: 5 * 60_000, run: () => sweepSandboxes({ db: database.db, lock, sandboxes, objects, snapshots, logger, idleMs }) },
    "purge-deleted": { everyMs: 10 * 60_000, run: () => purgeDeleted({ db: database.db, sandboxes, objects, logger }) },
    "prune-snapshots": { everyMs: 60 * 60_000, run: () => pruneSnapshots({ snapshots, objects, logger, keep: env.SNAPSHOTS_KEPT }) },
  },
});
const control = new RedisRunControl(publisher, subscriber);
const sinkFor = (runId: string) => createEventSink({ db: database.db, publisher, runId, logger });

const metrics = createRegistry("worker");
const runMetrics = createRunMetrics(metrics);
const { shutdown, active } = createRunWorker({
  connection,
  concurrency: env.WORKER_CONCURRENCY,
  graceMs: env.WORKER_SHUTDOWN_GRACE_MS,
  logger,
  handle: (job, signal) => withLogContext({ runId: job.runId, projectId: job.projectId }, async () => {
    const held = await claimProjectLock(lock, job.projectId, job.runId, logger);
    if (!held) {
      await sinkFor(job.runId)({ type: "run_failed", error: PROJECT_BUSY });
      return;
    }
    const abort = new AbortController();
    signal.addEventListener("abort", () => abort.abort(signal.reason), { once: true });
    const unwatch = await control.onStop(job.runId, () => abort.abort());
    const trace = langfuse?.trace(job);
    const startedAt = performance.now();
    let outcome = "crashed";
    try {
      const onEvent = sinkFor(job.runId);
      const onRound = snapshotRounds(job, { snapshots, queue: snapshotQueue.producer, logger });
      const registry = await modelsFor(job.projectId, (call) => {
        runMetrics.modelCalled(call);
        trace?.observe(call);
      });
      await processRun(job, { projects, sandboxes, restore, registry, onEvent, onRound, logger, signal: abort.signal });
      outcome = abort.signal.aborted ? "stopped" : "finished";
    } finally {
      runMetrics.runFinished(job.kind, outcome, (performance.now() - startedAt) / 1_000);
      await unwatch();
      await held.release();
      await trace?.finish();
    }
  }),
  async onJobLost(job, error) {
    await sinkFor(job.runId)({ type: "run_failed", error: `worker lost the run: ${error.message}` });
    await lock.release(job.projectId, job.runId);
  },
});

const runQueue = createRunQueue(connection);
watchGauge(metrics, "crafter_active_runs", "Runs being worked on", () => active.size);
watchGauge(metrics, "crafter_runs_waiting", "Runs waiting for a worker", () => runQueue.queue.getWaitingCount());
const ops = startOpsServer(env.METRICS_PORT, { registry: metrics, checks: { postgres: () => database.ping(), redis: () => connection.ping() } });
logger.info({ concurrency: env.WORKER_CONCURRENCY }, "worker started");

const stop = async (signal: string) => {
  logger.info({ signal }, "shutting down");
  await shutdown();
  await ops.stop();
  await runQueue.close();
  await stopMaintenance();
  await publishWorker.close();
  await snapshotWorker.close();
  await snapshotQueue.close();
  for (const client of [connection, publisher, subscriber]) client.disconnect();
  await database.close();
  process.exit(0);
};
process.once("SIGTERM", () => void stop("SIGTERM"));
process.once("SIGINT", () => void stop("SIGINT"));
