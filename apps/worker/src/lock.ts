import type { ProjectLock } from "@crafter/queue";
import type { Logger } from "@crafter/shared";

export const LOCK_REFRESH_MS = 60_000;

export function holdProjectLock(lock: ProjectLock, projectId: string, runId: string, logger: Logger, everyMs = LOCK_REFRESH_MS) {
  const timer = setInterval(async () => {
    try {
      if (!(await lock.refresh(projectId, runId))) logger.warn({ projectId }, "project lock is no longer held by this run");
    } catch (error) {
      logger.warn({ err: error, projectId }, "could not refresh the project lock");
    }
  }, everyMs);
  return {
    async release() {
      clearInterval(timer);
      await lock.release(projectId, runId);
    },
  };
}
