import { designVariants, messages, projects, runs, type Database, type Run } from "@crafter/db";
import { PAUSED_STATUSES } from "@crafter/shared";
import { and, desc, eq, gt, inArray } from "drizzle-orm";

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

    async design(runId: string, id: string) {
      const [row] = await db
        .select({ id: designVariants.id, title: designVariants.title, html: designVariants.html })
        .from(designVariants)
        .where(and(eq(designVariants.runId, runId), eq(designVariants.id, id)));
      return row;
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

    async hasBuilt(projectId: string): Promise<boolean> {
      const built = and(eq(runs.projectId, projectId), gt(runs.rounds, 0));
      return (await db.select({ id: runs.id }).from(runs).where(built).limit(1)).length > 0;
    },

    async hasPaused(projectId: string): Promise<boolean> {
      const paused = and(eq(runs.projectId, projectId), inArray(runs.status, [...PAUSED_STATUSES]));
      return (await db.select({ id: runs.id }).from(runs).where(paused).limit(1)).length > 0;
    },
  };
}

export type RunRepository = ReturnType<typeof createRunRepository>;
