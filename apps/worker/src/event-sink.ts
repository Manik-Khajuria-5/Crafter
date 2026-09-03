import type { EventSink } from "@crafter/agents";
import { appendRunEvent, type Database } from "@crafter/db";
import { EPHEMERAL_EVENTS, envelope, runEventsChannel, type AgentEvent, type LiveMessage, type Logger } from "@crafter/shared";

export interface Publisher {
  publish(channel: string, message: string): Promise<unknown>;
}

export type SinkOptions = { db: Database; publisher: Publisher; runId: string; logger?: Logger };

export function createEventSink({ db, publisher, runId, logger }: SinkOptions): EventSink {
  let chain: Promise<void> = Promise.resolve();
  const channel = runEventsChannel(runId);
  const send = (message: LiveMessage) => publisher.publish(channel, JSON.stringify(message));

  async function persist(event: AgentEvent): Promise<void> {
    if (EPHEMERAL_EVENTS.has(event.type)) {
      await send({ ephemeral: true, runId, event });
      return;
    }
    const result = await appendRunEvent(db, runId, event);
    if (!result.accepted) {
      logger?.warn({ runId, event: event.type, status: result.status }, "dropped an event the run state does not allow");
      return;
    }
    await send(envelope(result.id, runId, event, result.at));
  }

  return (event) => {
    chain = chain.then(() => persist(event));
    return chain;
  };
}
