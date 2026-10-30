import type { Run } from "@crafter/db";
import type { ProjectLock } from "@crafter/queue";
import type { Logger, RunJob, RunQueue } from "@crafter/shared";
import type { Announce } from "../events/announce";
import { HttpError, conflict } from "../http/errors";
import type { RunRepository } from "./repository";

export type LaunchDeps = { runs: RunRepository; queue: RunQueue; lock: ProjectLock; announce: Announce; logger: Logger };

export type LaunchRequest = Omit<RunJob, "runId">;

export function createRunLauncher({ runs, queue, lock, announce, logger }: LaunchDeps) {
  return async (request: LaunchRequest): Promise<Run> => {
    const { projectId, prompt } = request;
    const runId = crypto.randomUUID();
    if (!(await lock.acquire(projectId, runId))) {
      throw conflict(`a run is already in progress for this project: ${await lock.holder(projectId)}`);
    }
    let run;
    try {
      if (await runs.hasPaused(projectId)) throw conflict("a run is waiting for your answer, answer it or stop it first");
      run = await runs.create(projectId, prompt, runId);
    } catch (error) {
      await lock.release(projectId, runId);
      throw error;
    }
    try {
      await announce(runId, { type: "run_queued" });
      await queue.enqueue({ ...request, runId });
    } catch (error) {
      logger.error({ err: error, runId }, "failed to enqueue run");
      await announce(runId, { type: "run_failed", error: "could not schedule the run" });
      await lock.release(projectId, runId);
      throw new HttpError(503, "queue_unavailable", "could not schedule the run, try again shortly");
    }
    return run;
  };
}
