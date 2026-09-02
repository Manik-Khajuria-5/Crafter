import { afterEach, beforeEach, expect, test } from "bun:test";
import { createSnapshotRepository, projects, users, type DbHandle, type SnapshotRepository } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { createLogger } from "@crafter/shared";
import { MemoryObjectStore } from "@crafter/storage";
import { pruneSnapshots } from "./retention";

const logger = createLogger("retention-test", { level: "silent" });

let handle: DbHandle;
let snapshots: SnapshotRepository;
let objects: MemoryObjectStore;

beforeEach(async () => {
  handle = await createTestDb();
  snapshots = createSnapshotRepository(handle.db);
  objects = new MemoryObjectStore();
  await handle.db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
});

afterEach(() => handle.close());

async function projectWith(uploaded: number, pending = 0) {
  const [project] = await handle.db.insert(projects).values({ ownerId: "u1", name: "P" }).returning();
  const projectId = project!.id;
  for (let index = 1; index <= uploaded + pending; index += 1) {
    const commitSha = String(index).repeat(40).slice(0, 40);
    const objectKey = `${projectId}/${index}`;
    await snapshots.record({ projectId, round: index, commitSha, objectKey, createdAt: new Date(Date.UTC(2026, 7, 1, 0, index)) });
    if (index > uploaded) continue;
    await objects.put(objectKey, new Uint8Array([index]));
    await snapshots.markUploaded(projectId, commitSha, 1);
  }
  return projectId;
}

test("keeps the newest bundles of every project and the full version list", async () => {
  const busy = await projectWith(4, 1);
  const quiet = await projectWith(2);
  expect(await pruneSnapshots({ snapshots, objects, logger, keep: 2 })).toEqual({ pruned: 2, failed: 0 });
  expect([...objects.objects.keys()].sort()).toEqual([`${busy}/3`, `${busy}/4`, `${quiet}/1`, `${quiet}/2`].sort());
  expect((await snapshots.restorable(busy)).map((row) => row.round)).toEqual([4, 3]);
  expect(await snapshots.list(busy)).toHaveLength(5);
  expect(await pruneSnapshots({ snapshots, objects, logger, keep: 2 })).toEqual({ pruned: 0, failed: 0 });
});

test("retries objects it could not delete and never drops the last bundle", async () => {
  const projectId = await projectWith(2);
  objects.failWith = new Error("r2 down");
  expect(await pruneSnapshots({ snapshots, objects, logger, keep: 0 })).toEqual({ pruned: 0, failed: 1 });
  objects.failWith = undefined;
  expect(await pruneSnapshots({ snapshots, objects, logger, keep: 0 })).toEqual({ pruned: 1, failed: 0 });
  expect((await snapshots.restorable(projectId)).map((row) => row.round)).toEqual([2]);
});
