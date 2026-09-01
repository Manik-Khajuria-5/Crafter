import { restoreBundle, type Sandbox } from "@crafter/agents";
import type { SnapshotRepository } from "@crafter/db";
import type { Logger } from "@crafter/shared";
import type { ObjectStore } from "@crafter/storage";

export type RestoreDeps = {
  snapshots: Pick<SnapshotRepository, "restorable">;
  objects: ObjectStore;
  logger: Logger;
};

export type ProjectRestorer = (projectId: string, sandbox: Sandbox) => Promise<boolean>;

export function createRestorer({ snapshots, objects, logger }: RestoreDeps): ProjectRestorer {
  return async (projectId, sandbox) => {
    let failure: unknown;
    for (const snapshot of await snapshots.restorable(projectId)) {
      const { round, commitSha, objectKey } = snapshot;
      try {
        const { installed } = await restoreBundle(sandbox, await objects.get(objectKey), commitSha);
        logger.info({ projectId, round, commitSha, installed }, "project restored from snapshot");
        return true;
      } catch (error) {
        logger.warn({ err: error, projectId, round, objectKey }, "snapshot could not be restored, trying an older one");
        failure ??= error;
      }
    }
    if (failure) throw failure;
    return false;
  };
}
