import type { Redis } from "@crafter/queue";
import type { Logger } from "@crafter/shared";
import { Queue, Worker } from "bullmq";

export const MAINTENANCE_QUEUE = "maintenance";

export type MaintenanceTask = { everyMs: number; run: () => Promise<object> };

export type MaintenanceOptions = { connection: Redis; logger: Logger; tasks: Record<string, MaintenanceTask> };

export async function runTask(name: string, { tasks, logger }: Pick<MaintenanceOptions, "tasks" | "logger">): Promise<void> {
  const task = tasks[name];
  if (!task) {
    logger.warn({ task: name }, "skipping an unknown maintenance task");
    return;
  }
  logger.info({ task: name, ...(await task.run()) }, "maintenance task finished");
}

export async function startMaintenance(options: MaintenanceOptions) {
  const { connection, logger, tasks } = options;
  const queue = new Queue(MAINTENANCE_QUEUE, { connection });
  const worker = new Worker(MAINTENANCE_QUEUE, (job) => runTask(job.name, options), { connection, concurrency: 1, lockDuration: 120_000 });
  worker.on("failed", (job, error) => logger.error({ err: error, task: job?.name }, "maintenance task failed"));
  for (const [name, { everyMs }] of Object.entries(tasks)) {
    await queue.upsertJobScheduler(name, { every: everyMs }, { name, opts: { removeOnComplete: 10, removeOnFail: 50 } });
  }
  return async () => {
    await worker.close();
    await queue.close();
  };
}
