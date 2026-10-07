import { contextMessages, guestLinks, invites, runs, sessions, verifications, type Database } from "@crafter/db";
import { TERMINAL_STATUSES } from "@crafter/shared";
import { and, count, eq, inArray, lt, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";

const DAY_MS = 24 * 60 * 60_000;

export type PruneOptions = { dryRun?: boolean; keepDays?: number; now?: Date };

export type PruneReport = Record<"sessions" | "verifications" | "guestLinks" | "guestInvites" | "contextMessages", number>;

export async function pruneExpired(db: Database, { dryRun = false, keepDays = 30, now = new Date() }: PruneOptions = {}): Promise<PruneReport> {
  const cutoff = new Date(now.getTime() - keepDays * DAY_MS);
  const settled = db
    .select({ id: runs.id })
    .from(runs)
    .where(and(inArray(runs.status, [...TERMINAL_STATUSES]), lt(runs.finishedAt, cutoff)));

  return db.transaction(async (tx) => {
    const clear = async (table: PgTable, where: SQL | undefined): Promise<number> => {
      const [found] = await tx.select({ rows: count() }).from(table).where(where);
      if (!dryRun) await tx.delete(table).where(where);
      return found?.rows ?? 0;
    };
    return {
      sessions: await clear(sessions, lt(sessions.expiresAt, now)),
      verifications: await clear(verifications, lt(verifications.expiresAt, now)),
      guestInvites: await clear(invites, and(eq(invites.tier, "guest"), lt(invites.accessUntil, cutoff))),
      guestLinks: await clear(guestLinks, lt(guestLinks.expiresAt, cutoff)),
      contextMessages: await clear(contextMessages, inArray(contextMessages.runId, settled)),
    };
  });
}
