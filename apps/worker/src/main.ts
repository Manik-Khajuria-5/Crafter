import { ProviderRegistry } from "@crafter/agents";
import { createDb, createSnapshotRepository, runs } from "@crafter/db";
import { RedisProjectLock, RedisRunControl, createRedis, createSnapshotQueue } from "@crafter/queue";
import { commonEnv, createLogger, isTerminal, loadEnv } from "@crafter/shared";
import { storageEnvShape, storageFromEnv } from "@crafter/storage";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { createEventSink } from "./event-sink";
import { holdProjectLock } from "./lock";
import { startMaintenance } from "./maintenance";
import { processRun } from "./process-run";
import { createSnapshotWorker, snapshotRounds } from "./snapshots";
import { pruneSnapshots } from "./retention";
import { createRestorer } from "./restore";
import { createProjectStore, e2bSandboxes } from "./stores";
import { sweepSandboxes } from "./sweep";
import { createRunWorker } from "./worker";

const env = loadEnv({
  ...commonEnv,
  ...storageEnvShape,
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  E2B_API_KEY: z.string().min(1),
  E2B_TEMPLATE: z.string().min(1).default("crafter-react-dev"),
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
const registry = ProviderRegistry.fromEnv();
const projects = createProjectStore(database.db);
const sandboxes = e2bSandboxes(env.E2B_API_KEY, env.E2B_TEMPLATE);
const snapshots = createSnapshotRepository(database.db);
const objects = storageFromEnv(env);
const restore = createRestorer({ snapshots, objects, logger });
const snapshotQueue = createSnapshotQueue(connection);
const snapshotWorker = createSnapshotWorker({ connection, sandboxes, snapshots, objects, logger: logger.child({ queue: "snapshot" }) });
const lock = new RedisProjectLock(connection);
const idleMs = env.SANDBOX_IDLE_MINUTES * 60_000;
const stopMaintenance = await startMaintenance({
  connection,
  logger,
  tasks: {
    "sweep-sandboxes": { everyMs: 5 * 60_000, run: () => sweepSandboxes({ db: database.db, lock, sandboxes, objects, snapshots, logger, idleMs }) },
    "prune-snapshots": { everyMs: 60 * 60_000, run: () => pruneSnapshots({ snapshots, objects, logger, keep: env.SNAPSHOTS_KEPT }) },
  },
});
const control = new RedisRunControl(publisher, subscriber);
const sinkFor = (runId: string, projectId: string) => createEventSink({ db: database.db, publisher, runId, projectId });

const { shutdown } = createRunWorker({
  connection,
  concurrency: env.WORKER_CONCURRENCY,
  graceMs: env.WORKER_SHUTDOWN_GRACE_MS,
  logger,
  async handle(job, signal) {
    const runLogger = logger.child({ runId: job.runId });
    const held = holdProjectLock(lock, job.projectId, job.runId, runLogger);
    const abort = new AbortController();
    signal.addEventListener("abort", () => abort.abort(signal.reason), { once: true });
    const unwatch = await control.onStop(job.runId, () => abort.abort());
    try {
      const onEvent = await sinkFor(job.runId, job.projectId);
      const onRound = snapshotRounds(job, { snapshots, queue: snapshotQueue.producer, logger: runLogger });
      await processRun(job, { projects, sandboxes, restore, registry, onEvent, onRound, logger: runLogger, signal: abort.signal });
    } finally {
      await unwatch();
      await held.release();
    }
  },
  async onJobLost(job, error) {
    const [run] = await database.db.select({ status: runs.status }).from(runs).where(eq(runs.id, job.runId));
    if (run && !isTerminal(run.status)) await (await sinkFor(job.runId, job.projectId))({ type: "run_failed", error: `worker lost the run: ${error.message}` });
    await lock.release(job.projectId, job.runId);
  },
});

logger.info({ concurrency: env.WORKER_CONCURRENCY }, "worker started");

const stop = async (signal: string) => {
  logger.info({ signal }, "shutting down");
  await shutdown();
  await stopMaintenance();
  await snapshotWorker.close();
  await snapshotQueue.close();
  for (const client of [connection, publisher, subscriber]) client.disconnect();
  await database.close();
  process.exit(0);
};
process.once("SIGTERM", () => void stop("SIGTERM"));
process.once("SIGINT", () => void stop("SIGINT"));
