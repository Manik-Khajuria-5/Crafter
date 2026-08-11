import { afterEach, beforeEach, expect, test } from "bun:test";
import { messages, projects, runs, users, type DbHandle } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { createProjectStore } from "./stores";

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
  expect(await store.history(projectId, current!.id)).toEqual([
    { role: "user", content: [{ type: "text", text: "build a timer" }] },
    { role: "assistant", content: [{ type: "text", text: "Built a timer." }] },
  ]);
  await store.saveSandbox(projectId, "sbx", "https://p.test");
  expect(await store.sandboxState(projectId)).toEqual({ sandboxId: "sbx" });
});
