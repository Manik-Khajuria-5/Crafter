import { z } from "zod";

export const RUN_QUEUE = "run-agent";

export const runJobSchema = z.object({
  runId: z.uuid(),
  projectId: z.uuid(),
  prompt: z.string().min(1),
  kind: z.enum(["start", "followup"]),
});

export type RunJob = z.infer<typeof runJobSchema>;

export interface RunQueue {
  enqueue(job: RunJob): Promise<void>;
}

export const SNAPSHOT_QUEUE = "snapshot";

export const snapshotJobSchema = z.object({
  projectId: z.uuid(),
  runId: z.uuid(),
  sandboxId: z.string().min(1),
  round: z.number().int().nonnegative(),
  commitSha: z.string().regex(/^[0-9a-f]{40}$/),
});

export type SnapshotJob = z.infer<typeof snapshotJobSchema>;

export interface SnapshotQueue {
  enqueue(job: SnapshotJob): Promise<void>;
}
