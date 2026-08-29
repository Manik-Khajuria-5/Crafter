import { and, desc, eq, isNull } from "drizzle-orm";
import type { Database } from "../client";
import { snapshots, type NewSnapshot, type Snapshot } from "../schema";

const ofCommit = (projectId: string, commitSha: string) => and(eq(snapshots.projectId, projectId), eq(snapshots.commitSha, commitSha));

export function createSnapshotRepository(db: Database) {
  return {
    async record(snapshot: NewSnapshot): Promise<void> {
      await db.insert(snapshots).values(snapshot).onConflictDoNothing();
    },

    async markUploaded(projectId: string, commitSha: string, bytes: number): Promise<void> {
      await db.update(snapshots).set({ status: "UPLOADED", bytes, uploadedAt: new Date() }).where(ofCommit(projectId, commitSha));
    },

    async markFailed(projectId: string, commitSha: string): Promise<void> {
      await db.update(snapshots).set({ status: "FAILED" }).where(ofCommit(projectId, commitSha));
    },

    list(projectId: string): Promise<Snapshot[]> {
      return db.select().from(snapshots).where(eq(snapshots.projectId, projectId)).orderBy(desc(snapshots.createdAt));
    },

    async get(projectId: string, id: string): Promise<Snapshot | undefined> {
      const [row] = await db.select().from(snapshots).where(and(eq(snapshots.projectId, projectId), eq(snapshots.id, id)));
      return row;
    },

    restorable(projectId: string, limit = 3): Promise<Snapshot[]> {
      return db
        .select()
        .from(snapshots)
        .where(and(eq(snapshots.projectId, projectId), eq(snapshots.status, "UPLOADED"), isNull(snapshots.prunedAt)))
        .orderBy(desc(snapshots.createdAt))
        .limit(limit);
    },
  };
}

export type SnapshotRepository = ReturnType<typeof createSnapshotRepository>;
