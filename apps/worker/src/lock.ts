import type { ProjectLock } from "@crafter/queue";
import type { Logger } from "@crafter/shared";

export const LOCK_REFRESH_MS = 60_000;

export const PROJECT_BUSY = "another run is already working on this project";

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

export async function claimProjectLock(lock: ProjectLock, projectId: string, runId: string, logger: Logger, everyMs = LOCK_REFRESH_MS) {
  if (!(await lock.claim(projectId, runId))) {
    logger.warn({ projectId, holder: await lock.holder(projectId) }, "project lock is held by another run");
    return undefined;
  }
  return holdProjectLock(lock, projectId, runId, logger, everyMs);
}
