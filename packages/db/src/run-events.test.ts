import { afterEach, beforeEach, expect, test } from "bun:test";
import type { AgentEvent } from "@crafter/shared";
import { eq } from "drizzle-orm";
import type { DbHandle } from "./client";
import { listTodos } from "./repositories/todos";
import { appendRunEvent } from "./run-events";
import { events, messages, projects, runs, users } from "./schema";
import { createTestDb } from "./testing";

let handle: DbHandle;
let runId: string;

beforeEach(async () => {
  handle = await createTestDb();
  await handle.db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
  const [project] = await handle.db.insert(projects).values({ ownerId: "u1", name: "P" }).returning();
  const [run] = await handle.db.insert(runs).values({ projectId: project!.id, prompt: "go" }).returning();
  runId = run!.id;
});

afterEach(() => handle.close());

const append = (event: AgentEvent) => appendRunEvent(handle.db, runId, event);
const runRow = async () => (await handle.db.select().from(runs).where(eq(runs.id, runId)))[0]!;

test("numbers events and walks a run through a pause to completion", async () => {
  await append({ type: "run_started", prompt: "go" });
  expect(await append({ type: "clarification_needed", questions: [{ id: "q", question: "?" }] })).toMatchObject({ id: 2, status: "CLARIFICATION_NEEDED" });
  expect(await append({ type: "run_completed", summary: "too early" })).toEqual({ accepted: false, status: "CLARIFICATION_NEEDED" });
  await append({ type: "run_resumed" });
  await append({ type: "round_completed", round: 1 });
  expect(await append({ type: "run_completed", summary: "Built." })).toMatchObject({ accepted: true, id: 5 });
  expect(await runRow()).toMatchObject({ status: "COMPLETED", summary: "Built.", rounds: 2, finishedAt: expect.any(Date) });
  expect(await handle.db.select().from(messages)).toHaveLength(1);
});

test("nothing can be added to a finished or deleted run", async () => {
  await append({ type: "run_stopped" });
  const { finishedAt } = await runRow();
  expect(await append({ type: "run_failed", error: "late" })).toEqual({ accepted: false, status: "STOPPED" });
  expect(await runRow()).toMatchObject({ status: "STOPPED", error: null, finishedAt });
  expect(await handle.db.select().from(events)).toHaveLength(1);
  await handle.db.delete(runs);
  expect(await append({ type: "run_started", prompt: "go" })).toEqual({ accepted: false, status: null });
});

test("a plan becomes todo rows that later events update", async () => {
  const todo = (key: string, dependsOn: string[] = []) => ({
    key,
    title: key,
    detail: `build ${key}`,
    role: "coder" as const,
    dependsOn,
    files: [`src/${key}.ts`],
  });
  await append({ type: "todo_planned", todos: [todo("old")] });
  await append({ type: "todo_planned", todos: [todo("store"), todo("app", ["store"])] });
  await append({ type: "todo_updated", key: "store", status: "DONE", summary: "Exports store." });
  await append({ type: "todo_updated", key: "app", status: "RUNNING" });
  expect(await listTodos(handle.db, runId)).toEqual([
    expect.objectContaining({ key: "store", status: "DONE", summary: "Exports store.", detail: "build store", files: ["src/store.ts"] }),
    expect.objectContaining({ key: "app", status: "RUNNING", summary: null, dependsOn: ["store"] }),
  ]);
});
