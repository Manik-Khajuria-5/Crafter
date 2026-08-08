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
