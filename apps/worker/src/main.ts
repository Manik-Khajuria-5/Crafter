import { ProviderRegistry } from "@crafter/agents";
import { createDb } from "@crafter/db";
import { RedisProjectLock, RedisRunControl, createRedis } from "@crafter/queue";
import { RUN_QUEUE, commonEnv, createLogger, loadEnv, runJobSchema } from "@crafter/shared";
import { Worker } from "bullmq";
import { z } from "zod";
import { createEventSink } from "./event-sink";
import { holdProjectLock } from "./lock";
import { processRun } from "./process-run";
import { createProjectStore, e2bSandboxes } from "./stores";

const env = loadEnv({
  ...commonEnv,
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  E2B_API_KEY: z.string().min(1),
  E2B_TEMPLATE: z.string().min(1).default("crafter-react-dev"),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(4),
});

const logger = createLogger("worker");
const database = createDb(env.DATABASE_URL);
const connection = createRedis(env.REDIS_URL);
const publisher = createRedis(env.REDIS_URL);
const registry = ProviderRegistry.fromEnv();
const projects = createProjectStore(database.db);
const sandboxes = e2bSandboxes(env.E2B_API_KEY, env.E2B_TEMPLATE);
const lock = new RedisProjectLock(connection);
const control = new RedisRunControl(publisher, createRedis(env.REDIS_URL));

const worker = new Worker(
  RUN_QUEUE,
  async (job) => {
    const data = runJobSchema.parse(job.data);
    const runLogger = logger.child({ runId: data.runId });
    const held = holdProjectLock(lock, data.projectId, data.runId, runLogger);
    const abort = new AbortController();
    const unwatch = await control.onStop(data.runId, () => abort.abort());
    try {
      const onEvent = await createEventSink({ db: database.db, publisher, runId: data.runId, projectId: data.projectId });
      await processRun(data, { projects, sandboxes, registry, onEvent, logger: runLogger, signal: abort.signal });
    } finally {
      await unwatch();
      await held.release();
    }
  },
  { connection, concurrency: env.WORKER_CONCURRENCY },
);

worker.on("failed", (job, error) => logger.error({ err: error, jobId: job?.id }, "job failed"));
logger.info({ concurrency: env.WORKER_CONCURRENCY }, "worker started");
