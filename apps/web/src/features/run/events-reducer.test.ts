import { envelope, type AgentEvent, type LiveMessage } from "@crafter/shared/client";
import { describe, expect, test } from "bun:test";
import { feedReducer, initialFeed, isFinished, type FeedAction, type RunFeed } from "./events-reducer";
import { reconnectDelay } from "./use-run-events";

const RUN = "run-1";
const at = new Date("2026-08-16T10:00:00Z");
const persisted = (id: number, event: AgentEvent, runId = RUN): FeedAction => ({ type: "message", message: envelope(id, runId, event, at) });
const delta = (text: string, runId = RUN): FeedAction => ({
  type: "message",
  message: { ephemeral: true, runId, event: { type: "assistant_delta", text } } satisfies LiveMessage,
});
const play = (actions: FeedAction[], start: RunFeed = initialFeed(RUN)) => actions.reduce(feedReducer, start);

describe("feedReducer", () => {
  test("appends persisted events in order and tracks the last id", () => {
    const feed = play([persisted(1, { type: "run_started", prompt: "todo" }), persisted(2, { type: "assistant_text", text: "hi" })]);
    expect(feed.events.map((item) => item.id)).toEqual([1, 2]);
    expect(feed.lastId).toBe(2);
    expect(feed.status).toBe("IN_PROGRESS");
  });

  test("drops replayed and out of order ids", () => {
    const started = persisted(1, { type: "run_started", prompt: "todo" });
    const text = persisted(2, { type: "assistant_text", text: "hi" });
    const feed = play([started, text, started, text, persisted(2, { type: "assistant_text", text: "again" })]);
    expect(feed.events).toHaveLength(2);
  });

  test("ignores messages for other runs", () => {
    const feed = play([persisted(1, { type: "run_started", prompt: "x" }, "run-2"), delta("nope", "run-2")]);
    expect(feed).toEqual(initialFeed(RUN));
  });

  test("builds a draft from deltas and clears it on the final text", () => {
    const streaming = play([delta("Hel"), delta("lo")]);
    expect(streaming.draft).toBe("Hello");
    expect(streaming.events).toHaveLength(0);
    expect(feedReducer(streaming, persisted(3, { type: "assistant_text", text: "Hello" })).draft).toBe("");
  });

  test("keeps the latest preview url", () => {
    const feed = play([
      persisted(1, { type: "preview_ready", url: "https://5173-a.e2b.app" }),
      persisted(2, { type: "run_completed", summary: "done", previewUrl: "https://5173-b.e2b.app" }),
    ]);
    expect(feed.previewUrl).toBe("https://5173-b.e2b.app");
  });

  test("follows status through pauses and freezes it once the run ends", () => {
    const paused = play([persisted(1, { type: "clarification_needed", questions: [{ id: "q", question: "Colors?" }] })]);
    expect(paused.status).toBe("CLARIFICATION_NEEDED");
    expect(isFinished(paused)).toBe(false);
    const stopped = play([persisted(2, { type: "run_stopped" }), persisted(3, { type: "run_started", prompt: "late" })], paused);
    expect(stopped.status).toBe("STOPPED");
    expect(isFinished(stopped)).toBe(true);
  });

  test("resets for a new run and records connection changes once", () => {
    const feed = play([persisted(1, { type: "run_started", prompt: "x" }), { type: "connection", connection: "open" }]);
    expect(feed.connection).toBe("open");
    expect(feedReducer(feed, { type: "connection", connection: "open" })).toBe(feed);
    expect(feedReducer(feed, { type: "reset", runId: "run-2", status: "COMPLETED" })).toEqual(initialFeed("run-2", "COMPLETED"));
  });
});

test("reconnect delay backs off and caps", () => {
  expect([0, 1, 2, 3, 4, 10].map(reconnectDelay)).toEqual([1_000, 2_000, 4_000, 8_000, 15_000, 15_000]);
});

test("drafts from parallel todos do not mix into the chat", () => {
  const delta = (text: string, task?: string) =>
    ({ type: "message", message: { ephemeral: true, runId: "r1", event: { type: "assistant_delta", text, ...(task ? { task } : {}) } } }) as const;
  const feed = [delta("Hel"), delta("noise", "store"), delta("lo")].reduce(feedReducer, initialFeed("r1"));
  expect(feed.draft).toBe("Hello");
});
