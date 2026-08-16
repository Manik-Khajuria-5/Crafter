import { isTerminal, parseLiveMessage, type RunStatus } from "@crafter/shared/client";
import { useEffect, useReducer, useRef } from "react";
import { api } from "@/lib/api/client";
import { feedReducer, initialFeed, isFinished, type RunFeed } from "./events-reducer";

export const reconnectDelay = (attempt: number) => Math.min(15_000, 1_000 * 2 ** attempt);

export type EventSourceFactory = (url: string) => EventSource;

const openSource: EventSourceFactory = (url) => new EventSource(url, { withCredentials: true });

export function useRunEvents(runId: string | null, initialStatus: RunStatus = "IN_PROGRESS", open = openSource): RunFeed {
  const [feed, dispatch] = useReducer(feedReducer, initialFeed(runId, initialStatus));
  const feedRef = useRef(feed);
  feedRef.current = feed;

  useEffect(() => {
    dispatch({ type: "reset", runId, status: initialStatus });
    if (!runId) return;
    let source: EventSource | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let stopped = false;

    const close = () => {
      stopped = true;
      clearTimeout(timer);
      source?.close();
    };

    const connect = () => {
      dispatch({ type: "connection", connection: attempt === 0 ? "connecting" : "reconnecting" });
      source = open(api.runs.eventsUrl(runId, feedRef.current.lastId || undefined));
      source.onopen = () => {
        attempt = 0;
        dispatch({ type: "connection", connection: "open" });
      };
      source.onmessage = (event: MessageEvent<string>) => {
        const message = parseLiveMessage(event.data);
        if (!message) return;
        dispatch({ type: "message", message });
        feedRef.current = feedReducer(feedRef.current, { type: "message", message });
        if (isFinished(feedRef.current)) {
          close();
          dispatch({ type: "connection", connection: "closed" });
        }
      };
      source.onerror = () => {
        source?.close();
        if (stopped) return;
        if (isTerminal(initialStatus)) {
          close();
          dispatch({ type: "connection", connection: "closed" });
          return;
        }
        dispatch({ type: "connection", connection: "reconnecting" });
        timer = setTimeout(connect, reconnectDelay(attempt));
        attempt += 1;
      };
    };

    connect();
    return close;
  }, [runId, initialStatus, open]);

  return feed;
}
