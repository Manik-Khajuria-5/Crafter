import { PUBLISH_QUEUE, publishJobSchema, type PublishJob, type PublishQueue } from "@crafter/shared";
import { Queue } from "bullmq";
import type { Redis } from "ioredis";

export function createPublishQueue(connection: Redis) {
  const queue = new Queue<PublishJob, unknown, string>(PUBLISH_QUEUE, { connection });
  const producer: PublishQueue = {
    async enqueue(job) {
      const data = publishJobSchema.parse(job);
      await queue.add("publish", data, { jobId: data.operationId, attempts: 1, removeOnComplete: { age: 3_600 }, removeOnFail: { age: 604_800 } });
    },
  };
  return { producer, close: () => queue.close() };
}
