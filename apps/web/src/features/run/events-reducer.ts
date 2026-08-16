import { isEphemeral, isTerminal, statusForEvent, type EventEnvelope, type LiveMessage, type RunStatus } from "@crafter/shared/client";

export type Connection = "idle" | "connecting" | "open" | "reconnecting" | "closed";

export type RunFeed = {
  runId: string | null;
  lastId: number;
  events: EventEnvelope[];
  draft: string;
  status: RunStatus;
  previewUrl: string | null;
  ended: boolean;
  connection: Connection;
};

export type FeedAction =
  | { type: "reset"; runId: string | null; status?: RunStatus }
  | { type: "message"; message: LiveMessage }
  | { type: "connection"; connection: Connection };

export const initialFeed = (runId: string | null = null, status: RunStatus = "IN_PROGRESS"): RunFeed => ({
  runId,
  lastId: 0,
  events: [],
  draft: "",
  status,
  previewUrl: null,
  ended: false,
  connection: "idle",
});

function previewFrom(envelope: EventEnvelope, current: string | null): string | null {
  const { event } = envelope;
  if (event.type === "preview_ready") return event.url;
  if (event.type === "run_completed" && event.previewUrl) return event.previewUrl;
  return current;
}

function applyEnvelope(feed: RunFeed, envelope: EventEnvelope): RunFeed {
  if (envelope.runId !== feed.runId || envelope.id <= feed.lastId) return feed;
  const next = statusForEvent(envelope.event);
  const status = isTerminal(feed.status) ? feed.status : (next ?? feed.status);
  return {
    ...feed,
    lastId: envelope.id,
    events: [...feed.events, envelope],
    draft: envelope.event.type === "assistant_text" ? "" : feed.draft,
    status,
    previewUrl: previewFrom(envelope, feed.previewUrl),
    ended: feed.ended || (next !== undefined && isTerminal(next)),
  };
}

export function feedReducer(feed: RunFeed, action: FeedAction): RunFeed {
  switch (action.type) {
    case "reset":
      return initialFeed(action.runId, action.status);
    case "connection":
      return feed.connection === action.connection ? feed : { ...feed, connection: action.connection };
    case "message": {
      const { message } = action;
      if (!isEphemeral(message)) return applyEnvelope(feed, message);
      if (message.runId !== feed.runId || message.event.type !== "assistant_delta") return feed;
      return { ...feed, draft: feed.draft + message.event.text };
    }
  }
}

export const isFinished = (feed: RunFeed) => feed.ended;
