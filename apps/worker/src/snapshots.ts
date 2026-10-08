import { createBundle, type RoundRecord } from "@crafter/agents";
import type { NewSnapshot, SnapshotRepository } from "@crafter/db";
import type { Redis } from "@crafter/queue";
import { SNAPSHOT_QUEUE, snapshotJobSchema, withLogContext, type Logger, type RunJob, type SnapshotJob, type SnapshotQueue } from "@crafter/shared";
import { bundleKey, type ObjectStore } from "@crafter/storage";
import { Worker } from "bullmq";
import type { SandboxProvider } from "./process-run";

export type SnapshotDeps = {
  sandboxes: Pick<SandboxProvider, "connect">;
  objects: ObjectStore;
  snapshots: Pick<SnapshotRepository, "markUploaded" | "markFailed">;
  logger: Logger;
};

export async function processSnapshot(job: Omit<SnapshotJob, "runId">, deps: SnapshotDeps): Promise<void> {
  const key = bundleKey(job.projectId, job.commitSha);
  const sandbox = await deps.sandboxes.connect(job.sandboxId);
  const bundle = await createBundle(sandbox, job.commitSha);
  await deps.objects.put(key, bundle.bytes);
  await deps.snapshots.markUploaded(job.projectId, job.commitSha, bundle.bytes.length);
  deps.logger.info({ projectId: job.projectId, round: job.round, key, bytes: bundle.bytes.length }, "snapshot uploaded");
}

export type RoundSnapshotDeps = {
  snapshots: { record(snapshot: NewSnapshot): Promise<void> };
  queue: SnapshotQueue;
  logger: Logger;
};

export function snapshotRounds(job: RunJob, { snapshots, queue, logger }: RoundSnapshotDeps) {
  return async (record: RoundRecord, sandboxId: string): Promise<void> => {
    if (record.error) logger.warn({ err: record.error, round: record.round }, "could not commit the round");
    const { round, summary, filesChanged, commitSha } = record;
    if (!commitSha) return;
    const { projectId, runId } = job;
    try {
      await snapshots.record({ projectId, runId, round, summary, filesChanged, commitSha, objectKey: bundleKey(projectId, commitSha) });
      await queue.enqueue({ projectId, runId, sandboxId, round, commitSha });
    } catch (error) {
      logger.warn({ err: error, round: record.round }, "could not schedule the snapshot");
    }
  };
}

export type FailedAttempt = { data: unknown; attemptsMade: number; opts: { attempts?: number } };

export async function recordFailedAttempt(job: FailedAttempt, deps: Pick<SnapshotDeps, "snapshots">): Promise<void> {
  const parsed = snapshotJobSchema.safeParse(job.data);
  if (!parsed.success || job.attemptsMade < (job.opts.attempts ?? 1)) return;
  await deps.snapshots.markFailed(parsed.data.projectId, parsed.data.commitSha);
}

export function createSnapshotWorker(options: SnapshotDeps & { connection: Redis; concurrency?: number }) {
  const worker = new Worker(SNAPSHOT_QUEUE, async (job) => {
    const data = snapshotJobSchema.parse(job.data);
    return withLogContext({ runId: data.runId }, () => processSnapshot(data, options));
  }, {
    connection: options.connection,
    concurrency: options.concurrency ?? 2,
    lockDuration: 120_000,
  });
  worker.on("failed", (job, error) => {
    options.logger.warn({ err: error, jobId: job?.id, attempt: job?.attemptsMade }, "snapshot failed");
    if (!job) return;
    recordFailedAttempt(job, options).catch((cause: unknown) => options.logger.error({ err: cause }, "could not record the failed snapshot"));
  });
  return worker;
}
