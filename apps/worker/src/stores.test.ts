import { afterEach, beforeEach, expect, test } from "bun:test";
import { messages, projects, runs, users, type DbHandle } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { HISTORY_RUNS, createProjectStore } from "./stores";

let handle: DbHandle;

beforeEach(async () => {
  handle = await createTestDb();
});

afterEach(() => handle.close());

test("history replays earlier runs as alternating turns, excluding the current run", async () => {
  await handle.db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
  const [project] = await handle.db.insert(projects).values({ ownerId: "u1", name: "P" }).returning();
  const projectId = project!.id;
  const [earlier, current] = await handle.db.insert(runs).values([{ projectId, prompt: "one" }, { projectId, prompt: "two" }]).returning();
  const at = (seconds: number) => new Date(Date.UTC(2026, 7, 1, 0, 0, seconds));
  await handle.db.insert(messages).values([
    { projectId, runId: earlier!.id, role: "user", content: "build a timer", createdAt: at(1) },
    { projectId, runId: earlier!.id, role: "assistant", content: "Built a timer.", createdAt: at(2) },
    { projectId, runId: current!.id, role: "user", content: "make it blue", createdAt: at(3) },
  ]);
  const store = createProjectStore(handle.db);
  expect((await store.history(projectId, current!.id)).messages).toEqual([
    { role: "user", content: [{ type: "text", text: "build a timer" }] },
    { role: "assistant", content: [{ type: "text", text: "Built a timer." }] },
  ]);
  await store.saveSandbox(projectId, "sbx", "https://p.test");
  expect(await store.sandboxState(projectId)).toEqual({ sandboxId: "sbx" });
});

test("a run's saved conversation replaces its plain messages and survives odd characters", async () => {
  await handle.db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
  const [project] = await handle.db.insert(projects).values({ ownerId: "u1", name: "P" }).returning();
  const projectId = project!.id;
  const [run] = await handle.db.insert(runs).values({ projectId, prompt: "one", rounds: 2 }).returning();
  await handle.db.insert(messages).values({ projectId, runId: run!.id, role: "user", content: "one" });
  const store = createProjectStore(handle.db);
  await store.remember(run!.id, { role: "user", content: [{ type: "text", text: "one\0 \\u0000" }] });
  await store.remember(run!.id, { role: "assistant", content: [{ type: "tool_use", id: "t1", name: "read_file", input: { path: "a" } }] });
  const progress = await store.progress(run!.id);
  expect(progress.rounds).toBe(2);
  expect(progress.messages[0]).toEqual({ role: "user", content: [{ type: "text", text: "one \\u0000" }] });
  const { messages: history, earlierWork } = await store.history(projectId, crypto.randomUUID());
  expect(earlierWork).toBeUndefined();
  expect(history.slice(0, 2)).toEqual(progress.messages);
  expect(history[2]!.content[0]).toMatchObject({ type: "tool_result", toolUseId: "t1", isError: true });
});

test("runs that no longer fit the history are recalled as short summaries", async () => {
  await handle.db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
  const [project] = await handle.db.insert(projects).values({ ownerId: "u1", name: "P" }).returning();
  const projectId = project!.id;
  const rows = Array.from({ length: HISTORY_RUNS + 2 }, (_, index) => ({
    projectId,
    prompt: `ask ${index}`,
    summary: `result ${index}`,
    createdAt: new Date(Date.UTC(2026, 7, 1, 0, index)),
  }));
  await handle.db.insert(runs).values(rows);
  const { earlierWork } = await createProjectStore(handle.db).history(projectId, crypto.randomUUID());
  expect(earlierWork).toBe("- Asked: ask 0\n  Result: result 0\n- Asked: ask 1\n  Result: result 1");
});
