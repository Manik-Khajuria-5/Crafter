import { z } from "zod";

export const RUN_QUEUE = "run-agent";

const commitSha = z.string().regex(/^[0-9a-f]{40}$/);

export const rewindTargetSchema = z.object({ commitSha, version: z.number().int().positive() });

export type RewindTarget = z.infer<typeof rewindTargetSchema>;

export const runJobSchema = z.object({
  runId: z.uuid(),
  projectId: z.uuid(),
  prompt: z.string().min(1),
  kind: z.enum(["start", "followup", "rewind", "continue"]),
  rewindTo: rewindTargetSchema.optional(),
  turn: z.number().int().positive().optional(),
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
  commitSha,
});

export type SnapshotJob = z.infer<typeof snapshotJobSchema>;

export interface SnapshotQueue {
  enqueue(job: SnapshotJob): Promise<void>;
}

export const PUBLISH_QUEUE = "publish";

export const publishJobSchema = z.object({ projectId: z.uuid(), operationId: z.uuid() });

export type PublishJob = z.infer<typeof publishJobSchema>;

export interface PublishQueue {
  enqueue(job: PublishJob): Promise<void>;
}
