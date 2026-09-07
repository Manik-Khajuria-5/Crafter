import { appendRunEvent, type AppendResult, type Database } from "@crafter/db";
import { envelope, type AgentEvent } from "@crafter/shared";
import type { EventBus } from "./bus";

export type Announce = (runId: string, event: AgentEvent) => Promise<AppendResult>;

export function createAnnouncer(db: Database, bus: Pick<EventBus, "publish">): Announce {
  return async (runId, event) => {
    const result = await appendRunEvent(db, runId, event);
    if (result.accepted) await bus.publish(envelope(result.id, runId, event, result.at));
    return result;
  };
}
