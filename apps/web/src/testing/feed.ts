import { envelope, type AgentEvent } from "@crafter/shared/client";
import { feedReducer, initialFeed, type RunFeed } from "@/features/run/events-reducer";

export const playEvents = (events: AgentEvent[], runId = "r1"): RunFeed =>
  events.reduce((feed, event, index) => feedReducer(feed, { type: "message", message: envelope(index + 1, runId, event) }), initialFeed(runId));
