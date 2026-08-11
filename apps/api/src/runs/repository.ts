import { messages, projects, runs, type Database, type Run } from "@crafter/db";
import { and, desc, eq } from "drizzle-orm";

export function createRunRepository(db: Database) {
  return {
    async create(projectId: string, prompt: string, id: string = crypto.randomUUID()): Promise<Run> {
      return db.transaction(async (tx) => {
        const [run] = await tx.insert(runs).values({ id, projectId, prompt }).returning();
        await tx.insert(messages).values({ projectId, runId: run!.id, role: "user", content: prompt });
        await tx.update(projects).set({ updatedAt: new Date() }).where(eq(projects.id, projectId));
        return run!;
      });
    },

    async getOwned(ownerId: string, runId: string): Promise<Run | undefined> {
      const [row] = await db
        .select({ run: runs })
        .from(runs)
        .innerJoin(projects, eq(projects.id, runs.projectId))
        .where(and(eq(runs.id, runId), eq(projects.ownerId, ownerId)));
      return row?.run;
    },

    list(projectId: string): Promise<Run[]> {
      return db.select().from(runs).where(eq(runs.projectId, projectId)).orderBy(desc(runs.createdAt));
    },

    async markFailed(runId: string, error: string): Promise<void> {
      await db.update(runs).set({ status: "FAILED", error, finishedAt: new Date() }).where(eq(runs.id, runId));
    },
  };
}

export type RunRepository = ReturnType<typeof createRunRepository>;
