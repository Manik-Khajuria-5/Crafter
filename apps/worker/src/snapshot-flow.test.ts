import { afterEach, beforeEach, expect, test } from "bun:test";
import { ProjectRepo } from "@crafter/agents";
import { LocalSandbox } from "@crafter/agents/testing";
import { createSnapshotRepository, projects, runs, users, type DbHandle, type SnapshotRepository } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { createLogger, type RunJob, type SnapshotJob } from "@crafter/shared";
import { MemoryObjectStore } from "@crafter/storage";
import { processSnapshot, recordFailedAttempt, snapshotRounds } from "./snapshots";

const logger = createLogger("snapshot-flow", { level: "silent" });

let handle: DbHandle;
let sandbox: LocalSandbox;
let snapshots: SnapshotRepository;
let objects: MemoryObjectStore;
let run: RunJob;
let queued: SnapshotJob[];

beforeEach(async () => {
  handle = await createTestDb();
  sandbox = await LocalSandbox.create({ "src/App.tsx": "one" });
  snapshots = createSnapshotRepository(handle.db);
  objects = new MemoryObjectStore();
  queued = [];
  await handle.db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
  const [project] = await handle.db.insert(projects).values({ ownerId: "u1", name: "P" }).returning();
  const [row] = await handle.db.insert(runs).values({ projectId: project!.id, prompt: "go" }).returning();
  run = { runId: row!.id, projectId: project!.id, prompt: "go", kind: "start" };
  const repo = new ProjectRepo(sandbox);
  await repo.ensure();
  await sandbox.writeFile("src/App.tsx", "two");
  const commit = await repo.commit("round 1");
  const onRound = snapshotRounds(run, { snapshots, queue: { enqueue: async (job) => void queued.push(job) }, logger });
  await onRound({ round: 0, summary: "Built it.", filesChanged: commit.filesChanged, commitSha: commit.sha }, sandbox.id);
});

afterEach(async () => {
  await sandbox.kill();
  await handle.close();
});

const deps = () => ({ sandboxes: { connect: async () => sandbox }, objects, snapshots, logger });

test("a round goes from pending to uploaded with its object in storage", async () => {
  expect(await snapshots.list(run.projectId)).toEqual([expect.objectContaining({ status: "PENDING", summary: "Built it.", filesChanged: 1, runId: run.runId })]);
  await processSnapshot(queued[0]!, deps());
  const [row] = await snapshots.restorable(run.projectId);
  expect(await objects.exists(row!.objectKey)).toBe(true);
  expect(row!.bytes).toBe(objects.objects.get(row!.objectKey)!.length);
});

test("a storage outage stays pending until the last attempt, then fails", async () => {
  objects.failWith = new Error("r2 down");
  await expect(processSnapshot(queued[0]!, deps())).rejects.toThrow("r2 down");
  const attempt = (attemptsMade: number) => recordFailedAttempt({ data: queued[0], attemptsMade, opts: { attempts: 5 } }, deps());
  await attempt(4);
  expect((await snapshots.list(run.projectId))[0]!.status).toBe("PENDING");
  await attempt(5);
  expect((await snapshots.list(run.projectId))[0]!.status).toBe("FAILED");
  expect(await snapshots.restorable(run.projectId)).toEqual([]);
});
