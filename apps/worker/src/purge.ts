import { SandboxGoneError } from "@crafter/agents";
import { deletedProjects, type Database } from "@crafter/db";
import type { Logger } from "@crafter/shared";
import { projectPrefix, type ObjectStore } from "@crafter/storage";
import { asc, eq, isNotNull, lt } from "drizzle-orm";
import type { SandboxProvider } from "./process-run";

const SETTLE_MS = 60 * 60_000;
const BATCH = 100;

export type PurgeDeps = { db: Database; sandboxes: Pick<SandboxProvider, "connect">; objects: ObjectStore; logger: Logger; now?: () => number };

export async function purgeDeleted({ db, sandboxes, objects, logger, now = Date.now }: PurgeDeps): Promise<{ sandboxes: number; projects: number; failed: number }> {
  const result = { sandboxes: 0, projects: 0, failed: 0 };
  const attempt = async (projectId: string, work: () => Promise<void>) => {
    try {
      await work();
    } catch (error) {
      result.failed += 1;
      logger.warn({ err: error, projectId }, "could not clean up a deleted project");
    }
  };

  const running = await db.select().from(deletedProjects).where(isNotNull(deletedProjects.sandboxId)).orderBy(asc(deletedProjects.deletedAt)).limit(BATCH);
  for (const { projectId, sandboxId } of running) {
    await attempt(projectId, async () => {
      try {
        await (await sandboxes.connect(sandboxId!)).kill();
      } catch (error) {
        if (!(error instanceof SandboxGoneError)) throw error;
      }
      await db.update(deletedProjects).set({ sandboxId: null }).where(eq(deletedProjects.projectId, projectId));
      result.sandboxes += 1;
    });
  }

  const settled = new Date(now() - SETTLE_MS);
  const due = await db.select().from(deletedProjects).where(lt(deletedProjects.deletedAt, settled)).orderBy(asc(deletedProjects.deletedAt)).limit(BATCH);
  for (const { projectId } of due) {
    await attempt(projectId, async () => {
      for (const { key } of await objects.list(projectPrefix(projectId))) await objects.remove(key);
      await db.delete(deletedProjects).where(eq(deletedProjects.projectId, projectId));
      result.projects += 1;
    });
  }
  return result;
}
