import { createBundle, type RoundRecord } from "@crafter/agents";
import type { Redis } from "@crafter/queue";
import { SNAPSHOT_QUEUE, snapshotJobSchema, type Logger, type RunJob, type SnapshotJob, type SnapshotQueue } from "@crafter/shared";
import { bundleKey, type ObjectStore } from "@crafter/storage";
import { Worker } from "bullmq";
import type { SandboxProvider } from "./process-run";

export type SnapshotDeps = {
  sandboxes: Pick<SandboxProvider, "connect">;
  objects: ObjectStore;
  logger: Logger;
};

export async function processSnapshot(job: SnapshotJob, deps: SnapshotDeps): Promise<void> {
  const key = bundleKey(job.projectId, job.commitSha);
  const sandbox = await deps.sandboxes.connect(job.sandboxId);
  const bundle = await createBundle(sandbox, job.commitSha);
  await deps.objects.put(key, bundle.bytes);
  deps.logger.info({ projectId: job.projectId, round: job.round, key, bytes: bundle.bytes.length }, "snapshot uploaded");
}

export function snapshotRounds(job: RunJob, queue: SnapshotQueue, logger: Logger) {
  return async (record: RoundRecord, sandboxId: string): Promise<void> => {
    if (record.error) logger.warn({ err: record.error, round: record.round }, "could not commit the round");
    if (!record.commitSha) return;
    try {
      await queue.enqueue({ projectId: job.projectId, runId: job.runId, sandboxId, round: record.round, commitSha: record.commitSha });
    } catch (error) {
      logger.warn({ err: error, round: record.round }, "could not schedule the snapshot");
    }
  };
}

export function createSnapshotWorker(options: SnapshotDeps & { connection: Redis; concurrency?: number }) {
  const worker = new Worker(SNAPSHOT_QUEUE, async (job) => processSnapshot(snapshotJobSchema.parse(job.data), options), {
    connection: options.connection,
    concurrency: options.concurrency ?? 2,
    lockDuration: 120_000,
  });
  worker.on("failed", (job, error) => options.logger.warn({ err: error, jobId: job?.id, attempt: job?.attemptsMade }, "snapshot failed"));
  return worker;
}
