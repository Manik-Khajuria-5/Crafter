import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import type { DbHandle } from "./client";
import { events, messages, projects, runs, snapshots, todos, users } from "./schema";
import { createTestDb } from "./testing";

let handle: DbHandle;

beforeEach(async () => {
  handle = await createTestDb();
});

afterEach(async () => {
  await handle.close();
});

async function seed() {
  const { db } = handle;
  const [user] = await db.insert(users).values({ email: "a@example.com", name: "A" }).returning();
  const [project] = await db.insert(projects).values({ ownerId: user!.id, name: "Todo app" }).returning();
  const [run] = await db.insert(runs).values({ projectId: project!.id, prompt: "build a todo app" }).returning();
  await db.insert(events).values({ runId: run!.id, seq: 1, type: "run_started", payload: {} });
  await db.insert(messages).values({ projectId: project!.id, runId: run!.id, role: "user", content: "hi" });
  await db.insert(todos).values({ runId: run!.id, key: "t1", title: "Scaffold", role: "coder" });
  await db.insert(snapshots).values({ projectId: project!.id, runId: run!.id, round: 1, commitSha: "abc", objectKey: "k" });
  return { user: user!, project: project!, run: run! };
}

describe("schema", () => {
  test("defaults run status and todo arrays", async () => {
    const { run } = await seed();
    const [stored] = await handle.db.select().from(runs).where(eq(runs.id, run.id));
    expect(stored?.status).toBe("IN_PROGRESS");
    const [todo] = await handle.db.select().from(todos);
    expect(todo?.dependsOn).toEqual([]);
    expect(todo?.status).toBe("PENDING");
  });

  test("deleting a user cascades through every owned row", async () => {
    const { user } = await seed();
    await handle.db.delete(users).where(eq(users.id, user.id));
    for (const table of [projects, runs, events, messages, todos, snapshots]) {
      expect(await handle.db.select().from(table)).toHaveLength(0);
    }
  });

  test("deleting a run keeps messages and snapshots but detaches them", async () => {
    const { run } = await seed();
    await handle.db.delete(runs).where(eq(runs.id, run.id));
    const [message] = await handle.db.select().from(messages);
    const [snapshot] = await handle.db.select().from(snapshots);
    expect(message?.runId).toBeNull();
    expect(snapshot?.runId).toBeNull();
    expect(await handle.db.select().from(events)).toHaveLength(0);
  });

  test("event sequence numbers are unique per run", async () => {
    const { run } = await seed();
    const duplicate = handle.db.insert(events).values({ runId: run.id, seq: 1, type: "x", payload: {} }).execute();
    await expect(duplicate).rejects.toThrow();
  });
});
