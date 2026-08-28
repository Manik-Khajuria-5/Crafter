import { expect, test } from "bun:test";
import type { SnapshotJob } from "@crafter/shared";
import type { JobsOptions } from "bullmq";
import { BullSnapshotQueue } from "./snapshot-queue";

const job: SnapshotJob = {
  projectId: "0b6f1c1e-6a39-4d5c-9a0f-0d1f7a0f2a11",
  runId: "7d0a4a6e-58b5-4c53-8b8a-0e6f3f3b9c22",
  sandboxId: "sbx-1",
  round: 0,
  commitSha: "a".repeat(40),
};

test("queues each commit once with retries", async () => {
  const added: { data: SnapshotJob; options: JobsOptions }[] = [];
  const queue = new BullSnapshotQueue({ add: async (_name, data, options) => added.push({ data, options }) });
  await queue.enqueue(job);
  expect(added[0]).toMatchObject({ data: job, options: { attempts: 5, jobId: `${job.projectId}-${job.commitSha}` } });
  await expect(queue.enqueue({ ...job, commitSha: "HEAD" })).rejects.toThrow();
});
