import type { RunJob, RunQueue } from "@crafter/shared";

export class MemoryRunQueue implements RunQueue {
  readonly jobs: RunJob[] = [];
  failWith: Error | undefined;

  async enqueue(job: RunJob): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.jobs.push(job);
  }
}
