import type { Redis } from "@crafter/queue";
import { RUN_QUEUE, runJobSchema, type Logger, type RunJob } from "@crafter/shared";
import { Worker } from "bullmq";

export const SHUTDOWN_REASON = "worker shutting down";

export class ActiveRuns {
  private readonly controllers = new Map<string, AbortController>();

  start(runId: string): AbortSignal {
    const controller = new AbortController();
    this.controllers.set(runId, controller);
    return controller.signal;
  }

  finish(runId: string): void {
    this.controllers.delete(runId);
  }

  get size(): number {
    return this.controllers.size;
  }

  abortAll(reason: string): void {
    for (const controller of this.controllers.values()) controller.abort(reason);
  }
}

export async function drain(close: () => Promise<void>, active: ActiveRuns, graceMs: number): Promise<void> {
  const timer = setTimeout(() => active.abortAll(SHUTDOWN_REASON), graceMs);
  try {
    await close();
  } finally {
    clearTimeout(timer);
  }
}

export type RunWorkerOptions = {
  connection: Redis;
  concurrency: number;
  logger: Logger;
  graceMs?: number;
  handle: (job: RunJob, signal: AbortSignal) => Promise<void>;
  onJobLost: (job: RunJob, error: Error) => Promise<void>;
};

export function createRunWorker(options: RunWorkerOptions) {
  const active = new ActiveRuns();
  const worker = new Worker(
    RUN_QUEUE,
    async (job) => {
      const data = runJobSchema.parse(job.data);
      const signal = active.start(data.runId);
      try {
        await options.handle(data, signal);
      } finally {
        active.finish(data.runId);
      }
    },
    { connection: options.connection, concurrency: options.concurrency, lockDuration: 60_000, stalledInterval: 30_000, maxStalledCount: 1 },
  );

  worker.on("failed", (job, error) => {
    options.logger.error({ err: error, jobId: job?.id }, "run job failed");
    const parsed = runJobSchema.safeParse(job?.data);
    if (parsed.success) {
      options.onJobLost(parsed.data, error).catch((cause: unknown) => options.logger.error({ err: cause }, "could not record lost job"));
    }
  });
  worker.on("stalled", (jobId) => options.logger.warn({ jobId }, "run job stalled and will be retried once"));

  return {
    worker,
    active,
    shutdown: () => drain(() => worker.close(), active, options.graceMs ?? 25_000),
  };
}
