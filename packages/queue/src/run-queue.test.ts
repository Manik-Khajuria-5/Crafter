import { describe, expect, test } from "bun:test";
import type { RunJob } from "@crafter/shared";
import type { JobsOptions } from "bullmq";
import { BullRunQueue, RUN_JOB_OPTIONS, type JobAdder } from "./run-queue";

const job: RunJob = {
  runId: "6f1f5bd0-7c55-4a4f-9a3e-0d9d7f9b0c11",
  projectId: "0c8f4a43-8a6f-4bd5-b1a9-2b4f6ad1e7f2",
  prompt: "build a todo app",
  kind: "start",
};

function recorder() {
  const added: { name: string; data: RunJob; options: JobsOptions }[] = [];
  const adder: JobAdder = {
    add: async (name, data, options) => {
      added.push({ name, data, options });
    },
  };
  return { added, adder };
}

describe("BullRunQueue", () => {
  test("adds a validated job named by kind with a stable id", async () => {
    const { added, adder } = recorder();
    await new BullRunQueue(adder).enqueue(job);
    expect(added).toEqual([{ name: "start", data: job, options: { ...RUN_JOB_OPTIONS, jobId: `${job.runId}-start` } }]);
  });

  test("gives every continued turn its own job", async () => {
    const { added, adder } = recorder();
    const queue = new BullRunQueue(adder);
    await queue.enqueue({ ...job, kind: "continue", answers: [], turn: 4 });
    await queue.enqueue({ ...job, kind: "continue", answers: [], turn: 9 });
    expect(added.map((entry) => entry.options.jobId)).toEqual([`${job.runId}-continue-4`, `${job.runId}-continue-9`]);
  });

  test("never retries an agent run on its own", () => {
    expect(RUN_JOB_OPTIONS.attempts).toBe(1);
  });

  test("rejects malformed jobs before they reach redis", async () => {
    const { added, adder } = recorder();
    await expect(new BullRunQueue(adder).enqueue({ ...job, runId: "nope" })).rejects.toThrow();
    expect(added).toEqual([]);
  });
});
