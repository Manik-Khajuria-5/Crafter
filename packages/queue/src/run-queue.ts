import { RUN_QUEUE, runJobSchema, type RunJob, type RunQueue } from "@crafter/shared";
import { Queue, type JobsOptions } from "bullmq";
import type { Redis } from "ioredis";

export const RUN_JOB_OPTIONS: JobsOptions = {
  attempts: 1,
  removeOnComplete: { age: 24 * 60 * 60, count: 1_000 },
  removeOnFail: { age: 7 * 24 * 60 * 60 },
};

export type JobAdder = { add(name: string, data: RunJob, options: JobsOptions): Promise<unknown> };

export const runJobId = ({ runId, kind, turn }: RunJob) => [runId, kind, ...(turn ? [turn] : [])].join("-");

export class BullRunQueue implements RunQueue {
  constructor(private readonly queue: JobAdder) {}

  async enqueue(job: RunJob): Promise<void> {
    const data = runJobSchema.parse(job);
    await this.queue.add(data.kind, data, { ...RUN_JOB_OPTIONS, jobId: runJobId(data) });
  }
}

export function createRunQueue(connection: Redis) {
  const queue = new Queue<RunJob, unknown, string>(RUN_QUEUE, { connection });
  return { queue, producer: new BullRunQueue(queue), close: () => queue.close() };
}
