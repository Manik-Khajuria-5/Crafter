import { SNAPSHOT_QUEUE, snapshotJobSchema, type SnapshotJob, type SnapshotQueue } from "@crafter/shared";
import { Queue, type JobsOptions } from "bullmq";
import type { Redis } from "ioredis";

export const SNAPSHOT_JOB_OPTIONS: JobsOptions = {
  attempts: 5,
  backoff: { type: "exponential", delay: 2_000 },
  removeOnComplete: { age: 60 * 60, count: 1_000 },
  removeOnFail: { age: 7 * 24 * 60 * 60 },
};

export type SnapshotJobAdder = { add(name: string, data: SnapshotJob, options: JobsOptions): Promise<unknown> };

export const snapshotJobId = (job: SnapshotJob) => `${job.projectId}-${job.commitSha}`;

export class BullSnapshotQueue implements SnapshotQueue {
  constructor(private readonly queue: SnapshotJobAdder) {}

  async enqueue(job: SnapshotJob): Promise<void> {
    const data = snapshotJobSchema.parse(job);
    await this.queue.add("upload", data, { ...SNAPSHOT_JOB_OPTIONS, jobId: snapshotJobId(data) });
  }
}

export function createSnapshotQueue(connection: Redis) {
  const queue = new Queue<SnapshotJob, unknown, string>(SNAPSHOT_QUEUE, { connection });
  return { queue, producer: new BullSnapshotQueue(queue), close: () => queue.close() };
}
