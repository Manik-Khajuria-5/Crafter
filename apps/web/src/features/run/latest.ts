import type { AgentEventOf, AgentEventType } from "@crafter/shared/client";
import type { RunFeed } from "./events-reducer";

export type LatestEvent<Type extends AgentEventType> = { id: number; event: AgentEventOf<Type> };

export function latestEvent<Type extends AgentEventType>(feed: RunFeed, type: Type): LatestEvent<Type> | null {
  const found = feed.events.findLast(({ event }) => event.type === type);
  return found ? { id: found.id, event: found.event as AgentEventOf<Type> } : null;
}
