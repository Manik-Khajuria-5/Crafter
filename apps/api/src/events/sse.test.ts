import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { events, runs } from "@crafter/db";
import { envelope, type AgentEvent, type LiveMessage } from "@crafter/shared";
import { eq } from "drizzle-orm";
import { createHarness, type Harness } from "../testing/harness";
import { formatSse, parseLastEventId } from "./sse";

let harness: Harness;
let runId: string;

beforeEach(async () => {
  harness = await createHarness();
  const project = (await harness.call("alice", "POST", "/projects", { name: "P" })).body.project;
  runId = (await harness.call("alice", "POST", `/projects/${project.id}/runs`, { prompt: "go" })).body.run.id;
});

afterEach(() => harness.close());

async function store(seq: number, event: AgentEvent) {
  await harness.db.insert(events).values({ runId, seq, type: event.type, payload: event });
}

function open(headers: Record<string, string> = {}, query = "") {
  return harness.app.handle(
    new Request(`http://api.test/runs/${runId}/events${query}`, { headers: { authorization: "Bearer alice", ...headers } }),
  );
}

async function readMessages(response: Response, count: number): Promise<{ id?: number; message: LiveMessage }[]> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let text = "";
  const frames = () => text.split("\n\n").filter((frame) => frame.includes("data: "));
  while (frames().length < count) {
    const { value, done } = await reader.read();
    if (done) break;
    text += decoder.decode(value);
  }
  await reader.cancel();
  return frames().map((frame) => {
    const id = /^id: (\d+)$/m.exec(frame)?.[1];
    return { ...(id ? { id: Number(id) } : {}), message: JSON.parse(/^data: (.*)$/m.exec(frame)![1]!) };
  });
}

const started: AgentEvent = { type: "run_started", prompt: "go" };
const call: AgentEvent = { type: "tool_call", callId: "c", name: "list_files", input: {} };
const done: AgentEvent = { type: "run_completed", summary: "ok" };

describe("GET /runs/:id/events", () => {
  test("replays stored events, then tails live ones until the run ends", async () => {
    await store(1, started);
    const response = await open();
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const reading = readMessages(response, 4);
    await Bun.sleep(10);
    harness.bus.publish({ ephemeral: true, runId, event: { type: "assistant_delta", text: "hi" } });
    harness.bus.publish(envelope(2, runId, call));
    harness.bus.publish(envelope(3, runId, done));
    const messages = await reading;
    expect(messages.map((entry) => entry.id)).toEqual([1, undefined, 2, 3]);
    expect(messages.map((entry) => entry.message.event.type)).toEqual(["run_started", "assistant_delta", "tool_call", "run_completed"]);
  });

  test("resumes after Last-Event-ID without duplicates", async () => {
    await store(1, started);
    await store(2, call);
    await store(3, done);
    await harness.db.update(runs).set({ status: "COMPLETED" }).where(eq(runs.id, runId));
    const viaHeader = await readMessages(await open({ "last-event-id": "1" }), 5);
    expect(viaHeader.map((entry) => entry.id)).toEqual([2, 3]);
    const viaQuery = await readMessages(await open({}, "?after=2"), 5);
    expect(viaQuery.map((entry) => entry.id)).toEqual([3]);
  });

  test("drops live events already sent during replay", async () => {
    await store(1, started);
    await store(2, call);
    const response = await open();
    const reading = readMessages(response, 3);
    await Bun.sleep(10);
    harness.bus.publish(envelope(2, runId, call));
    harness.bus.publish(envelope(3, runId, done));
    expect((await reading).map((entry) => entry.id)).toEqual([1, 2, 3]);
  });

  test("is private to the owner", async () => {
    const response = await harness.app.handle(new Request(`http://api.test/runs/${runId}/events`, { headers: { authorization: "Bearer bob" } }));
    expect(response.status).toBe(404);
  });
});

test("helpers format frames and parse ids defensively", () => {
  expect(formatSse(envelope(7, "r", call, new Date(0)))).toStartWith("id: 7\ndata: {");
  expect(formatSse({ ephemeral: true, runId: "r", event: { type: "assistant_delta", text: "x" } })).toStartWith("data: {");
  expect(parseLastEventId("12", "3")).toBe(12);
  expect(parseLastEventId(null, "3")).toBe(3);
  expect(parseLastEventId("abc", undefined)).toBe(0);
  expect(parseLastEventId("-4", undefined)).toBe(0);
});
