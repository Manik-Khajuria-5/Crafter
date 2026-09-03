import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { events, messages, projects, runs, users, type DbHandle } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { parseLiveMessage, runEventsChannel, type LiveMessage } from "@crafter/shared";
import { eq } from "drizzle-orm";
import { createEventSink, type Publisher } from "./event-sink";

let handle: DbHandle;
let runId: string;
let published: { channel: string; message: LiveMessage }[];
const publisher: Publisher = {
  publish: async (channel, raw) => published.push({ channel, message: parseLiveMessage(raw)! }),
};

beforeEach(async () => {
  handle = await createTestDb();
  published = [];
  await handle.db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
  const [project] = await handle.db.insert(projects).values({ ownerId: "u1", name: "P" }).returning();
  const [run] = await handle.db.insert(runs).values({ projectId: project!.id, prompt: "go" }).returning();
  runId = run!.id;
});

afterEach(() => handle.close());

const runRow = async () => (await handle.db.select().from(runs).where(eq(runs.id, runId)))[0]!;

describe("createEventSink", () => {
  test("persists events in order, publishes envelopes and keeps deltas ephemeral", async () => {
    const sink = createEventSink({ db: handle.db, publisher, runId });
    await Promise.all([
      sink({ type: "run_started", prompt: "go" }),
      sink({ type: "assistant_delta", text: "Hel" }),
      sink({ type: "tool_call", callId: "c1", name: "list_files", input: {} }),
    ]);
    const rows = await handle.db.select().from(events).where(eq(events.runId, runId));
    expect(rows.map((row) => [row.seq, row.type])).toEqual([[1, "run_started"], [2, "tool_call"]]);
    expect(published.map((entry) => entry.channel)).toEqual(Array(3).fill(runEventsChannel(runId)));
    expect(published.map((entry) => ("id" in entry.message ? entry.message.id : "ephemeral"))).toEqual([1, "ephemeral", 2]);
  });

  test("derives run status and summary from terminal events and stores the reply", async () => {
    const sink = createEventSink({ db: handle.db, publisher, runId });
    await sink({ type: "round_completed", round: 1 });
    await sink({ type: "run_completed", summary: "Built it.", previewUrl: "https://p.test" });
    expect(await runRow()).toMatchObject({ status: "COMPLETED", summary: "Built it.", rounds: 2, finishedAt: expect.any(Date) });
    expect(await handle.db.select().from(messages)).toEqual([expect.objectContaining({ role: "assistant", content: "Built it.", runId })]);
  });

  test("records failures and continues numbering for a resumed run", async () => {
    await (createEventSink({ db: handle.db, publisher, runId }))({ type: "run_started", prompt: "go" });
    const resumed = createEventSink({ db: handle.db, publisher, runId });
    await resumed({ type: "run_failed", error: "sandbox died" });
    expect(await runRow()).toMatchObject({ status: "FAILED", error: "sandbox died" });
    expect(published.at(-1)!.message).toMatchObject({ id: 2, event: { type: "run_failed" } });
  });

  test("does not publish events the run can no longer take", async () => {
    const sink = createEventSink({ db: handle.db, publisher, runId });
    await sink({ type: "run_stopped" });
    await sink({ type: "run_failed", error: "late" });
    expect(published).toHaveLength(1);
    expect(await runRow()).toMatchObject({ status: "STOPPED", error: null });
  });
});
