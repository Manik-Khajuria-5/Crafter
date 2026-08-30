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
    const [latest] = await snapshots.restorable(projectId);
    if (!latest) return false;
    const { installed } = await restoreBundle(sandbox, await objects.get(latest.objectKey), latest.commitSha);
    logger.info({ projectId, round: latest.round, commitSha: latest.commitSha, installed }, "project restored from snapshot");
    return true;
  };
}
