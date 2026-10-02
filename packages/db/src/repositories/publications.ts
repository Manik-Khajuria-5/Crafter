import { and, eq, lt, ne, or } from "drizzle-orm";
import type { Database } from "../client";
import { publications, type Publication, type PublicationAction } from "../schema";

export const OPERATION_TIMEOUT_MS = 15 * 60_000;

export type BeginResult = { ok: true; publication: Publication } | { ok: false; reason: "busy" | "taken" };

export type LiveState = { url: string; deploymentId: string };

export function createPublicationRepository(db: Database) {
  const takenByAnother = async (projectId: string, slug: string) => {
    const others = and(ne(publications.projectId, projectId), or(eq(publications.slug, slug), eq(publications.liveSlug, slug)));
    return (await db.select({ id: publications.projectId }).from(publications).where(others).limit(1)).length > 0;
  };

  return {
    async get(projectId: string): Promise<Publication | undefined> {
      const [row] = await db.select().from(publications).where(eq(publications.projectId, projectId));
      return row;
    },

    isTaken: takenByAnother,

    async begin(projectId: string, action: PublicationAction, slug: string, now = new Date()): Promise<BeginResult> {
      if (await takenByAnother(projectId, slug)) return { ok: false, reason: "taken" };
      const operation = { slug, action, status: "PENDING" as const, operationId: crypto.randomUUID(), error: null, startedAt: now };
      const idle = or(ne(publications.status, "PENDING"), lt(publications.startedAt, new Date(now.getTime() - OPERATION_TIMEOUT_MS)));
      try {
        const [publication] = await db
          .insert(publications)
          .values({ projectId, ...operation })
          .onConflictDoUpdate({ target: publications.projectId, set: operation, setWhere: idle! })
          .returning();
        return publication ? { ok: true, publication } : { ok: false, reason: "busy" };
      } catch (error) {
        if (await takenByAnother(projectId, slug)) return { ok: false, reason: "taken" };
        throw error;
      }
    },

    async succeed(operationId: string, live: LiveState | null): Promise<boolean> {
      const state = live
        ? { ...live, liveSlug: publications.slug, publishedAt: new Date() }
        : { url: null, deploymentId: null, liveSlug: null, publishedAt: null };
      const rows = await db
        .update(publications)
        .set({ ...state, status: "SUCCEEDED", error: null })
        .where(and(eq(publications.operationId, operationId), eq(publications.status, "PENDING")))
        .returning({ id: publications.projectId });
      return rows.length > 0;
    },

    async fail(operationId: string, error: string): Promise<void> {
      await db
        .update(publications)
        .set({ status: "FAILED", error })
        .where(and(eq(publications.operationId, operationId), eq(publications.status, "PENDING")));
    },
  };
}

export type PublicationRepository = ReturnType<typeof createPublicationRepository>;
