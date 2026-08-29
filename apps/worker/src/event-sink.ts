import type { EventSink } from "@crafter/agents";
import { events, messages, runs, type Database, type NewRun } from "@crafter/db";
import {
  EPHEMERAL_EVENTS,
  envelope,
  isTerminal,
  runEventsChannel,
  statusForEvent,
  type AgentEvent,
  type LiveMessage,
} from "@crafter/shared";
import { eq, max } from "drizzle-orm";

export interface Publisher {
  publish(channel: string, message: string): Promise<unknown>;
}

export type SinkOptions = { db: Database; publisher: Publisher; runId: string; projectId: string };

function runChanges(event: AgentEvent): Partial<NewRun> {
  const status = statusForEvent(event);
  const changes: Partial<NewRun> = status ? { status } : {};
  if (status && isTerminal(status)) changes.finishedAt = new Date();
  if (event.type === "run_completed") changes.summary = event.summary;
  if (event.type === "run_failed") changes.error = event.error;
  if (event.type === "round_completed") changes.rounds = event.round + 1;
  return changes;
}

export async function createEventSink(options: SinkOptions): Promise<EventSink> {
  const { db, publisher, runId, projectId } = options;
  const [row] = await db.select({ last: max(events.seq) }).from(events).where(eq(events.runId, runId));
  let seq = row?.last ?? 0;
  let chain: Promise<void> = Promise.resolve();
  const channel = runEventsChannel(runId);
  const send = (message: LiveMessage) => publisher.publish(channel, JSON.stringify(message));

  async function persist(event: AgentEvent): Promise<void> {
    if (EPHEMERAL_EVENTS.has(event.type)) {
      await send({ ephemeral: true, runId, event });
      return;
    }
    seq += 1;
    const id = seq;
    await db.transaction(async (tx) => {
      await tx.insert(events).values({ runId, seq: id, type: event.type, payload: event });
      const changes = runChanges(event);
      if (Object.keys(changes).length > 0) await tx.update(runs).set(changes).where(eq(runs.id, runId));
      if (event.type === "run_completed") {
        await tx.insert(messages).values({ projectId, runId, role: "assistant", content: event.summary });
      }
    });
    await send(envelope(id, runId, event));
  }

  return (event) => {
    chain = chain.then(() => persist(event));
    return chain;
  };
}
