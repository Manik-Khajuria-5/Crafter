import { events, type Database } from "@crafter/db";
import { agentEventSchema, type EventEnvelope } from "@crafter/shared";
import { and, asc, eq, gt } from "drizzle-orm";

export const REPLAY_LIMIT = 5_000;

export function createEventRepository(db: Database) {
  return {
    async after(runId: string, afterSeq: number): Promise<EventEnvelope[]> {
      const rows = await db
        .select()
        .from(events)
        .where(and(eq(events.runId, runId), gt(events.seq, afterSeq)))
        .orderBy(asc(events.seq))
        .limit(REPLAY_LIMIT);
      return rows.map((row) => ({ id: row.seq, runId, ts: row.createdAt.toISOString(), event: agentEventSchema.parse(row.payload) }));
    },
  };
}

export type EventRepository = ReturnType<typeof createEventRepository>;
