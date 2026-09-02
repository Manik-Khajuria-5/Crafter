import type { SnapshotRepository } from "@crafter/db";
import type { Logger } from "@crafter/shared";
import type { ObjectStore } from "@crafter/storage";

export const PRUNE_BATCH = 200;

export type RetentionDeps = {
  snapshots: Pick<SnapshotRepository, "prunable" | "markPruned">;
  objects: ObjectStore;
  logger: Logger;
  keep: number;
};

export async function pruneSnapshots({ snapshots, objects, logger, keep }: RetentionDeps): Promise<{ pruned: number; failed: number }> {
  const result = { pruned: 0, failed: 0 };
  for (const { id, objectKey } of await snapshots.prunable(Math.max(1, keep), PRUNE_BATCH)) {
    try {
      await objects.remove(objectKey);
      await snapshots.markPruned(id);
      result.pruned += 1;
    } catch (error) {
      logger.warn({ err: error, objectKey }, "could not prune a snapshot");
      result.failed += 1;
    }
  }
  return result;
}
