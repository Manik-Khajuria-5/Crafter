import { afterEach, beforeEach, expect, test } from "bun:test";
import { FakeSandbox, ProjectRepo, SandboxGoneError, type Sandbox } from "@crafter/agents";
import { LocalSandbox } from "@crafter/agents/testing";
import { createSnapshotRepository, projects, runs, users, type DbHandle } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { MemoryProjectLock } from "@crafter/queue";
import { createLogger } from "@crafter/shared";
import { MemoryObjectStore } from "@crafter/storage";
import { eq } from "drizzle-orm";
import { runTask } from "./maintenance";
import { sweepSandboxes, type SweepDeps } from "./sweep";

const logger = createLogger("sweep-test", { level: "silent" });
const old = new Date(Date.UTC(2026, 7, 1));

let handle: DbHandle;
let boxes: Map<string, Sandbox>;
let deps: SweepDeps;

beforeEach(async () => {
  handle = await createTestDb();
  boxes = new Map();
  await handle.db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
  deps = {
    db: handle.db,
    lock: new MemoryProjectLock(),
    sandboxes: {
      connect: async (id) => {
        const box = boxes.get(id);
        if (!box) throw new SandboxGoneError(id);
        return box;
      },
    },
    objects: new MemoryObjectStore(),
    snapshots: createSnapshotRepository(handle.db),
    logger,
    idleMs: 60_000,
  };
});

afterEach(() => handle.close());

async function project(sandboxId: string, updatedAt = old) {
  const [row] = await handle.db.insert(projects).values({ ownerId: "u1", name: sandboxId, sandboxId, previewUrl: "https://p", updatedAt }).returning();
  return row!.id;
}

const read = async (id: string) => (await handle.db.select().from(projects).where(eq(projects.id, id)))[0]!;

test("closes idle sandboxes, forgets dead ones and leaves busy or recent ones alone", async () => {
  const idleBox = new FakeSandbox({}, "idle");
  boxes.set("idle", idleBox);
  const idle = await project("idle");
  const dead = await project("dead");
  const building = await project("building");
  await handle.db.insert(runs).values({ projectId: building, prompt: "go" });
  const locked = await project("locked");
  await deps.lock.acquire(locked, "run");
  const recent = await project("recent", new Date());
  expect(await sweepSandboxes(deps)).toEqual({ closed: 2, kept: 1 });
  expect(idleBox.killed).toBe(true);
  expect(await read(idle)).toMatchObject({ sandboxId: null, previewUrl: null, updatedAt: old });
  expect((await read(dead)).sandboxId).toBeNull();
  for (const id of [building, locked, recent]) expect((await read(id)).sandboxId).not.toBeNull();
  expect(await deps.lock.holder(idle)).toBeNull();
});

test("backs up unsaved work first and keeps the sandbox when that fails", async () => {
  const box = await LocalSandbox.create({ "a.ts": "work" });
  boxes.set("unsaved", box);
  const id = await project("unsaved");
  const repo = new ProjectRepo(box);
  await repo.ensure();
  const commitSha = (await repo.head())!;
  await createSnapshotRepository(handle.db).record({ projectId: id, round: 0, commitSha, objectKey: `projects/${id}/${commitSha}.bundle` });
  const objects = deps.objects as MemoryObjectStore;
  objects.failWith = new Error("r2 down");
  expect(await sweepSandboxes(deps)).toEqual({ closed: 0, kept: 1 });
  expect(box.killed).toBe(false);
  objects.failWith = undefined;
  expect(await sweepSandboxes(deps)).toEqual({ closed: 1, kept: 0 });
  expect(await objects.exists(`projects/${id}/${commitSha}.bundle`)).toBe(true);
  expect(box.killed).toBe(true);
});

test("runTask runs known tasks and ignores retired ones", async () => {
  let ran = 0;
  const tasks = { sweep: { everyMs: 1, run: async () => ({ ran: (ran += 1) }) } };
  await runTask("sweep", { tasks, logger });
  await runTask("retired", { tasks, logger });
  expect(ran).toBe(1);
});
