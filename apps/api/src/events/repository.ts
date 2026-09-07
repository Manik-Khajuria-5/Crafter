import { events, type Database } from "@crafter/db";
import { agentEventSchema, type AgentEventOf, type AgentEventType, type EventEnvelope } from "@crafter/shared";
import { and, asc, desc, eq, gt } from "drizzle-orm";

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

    async latest<Type extends AgentEventType>(runId: string, type: Type): Promise<AgentEventOf<Type> | undefined> {
      const [row] = await db
        .select({ payload: events.payload })
        .from(events)
        .where(and(eq(events.runId, runId), eq(events.type, type)))
        .orderBy(desc(events.seq))
        .limit(1);
      return row ? (agentEventSchema.parse(row.payload) as AgentEventOf<Type>) : undefined;
    },
  };
}

export type EventRepository = ReturnType<typeof createEventRepository>;
