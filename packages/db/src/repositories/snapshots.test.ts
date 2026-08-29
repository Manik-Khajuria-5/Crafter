import { afterEach, beforeEach, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import type { DbHandle } from "../client";
import { projects, snapshots, users } from "../schema";
import { createTestDb } from "../testing";
import { createSnapshotRepository, type SnapshotRepository } from "./snapshots";

let handle: DbHandle;
let repository: SnapshotRepository;
let projectId: string;

const sha = (digit: number) => String(digit).repeat(40);

beforeEach(async () => {
  handle = await createTestDb();
  repository = createSnapshotRepository(handle.db);
  await handle.db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
  const [project] = await handle.db.insert(projects).values({ ownerId: "u1", name: "P" }).returning();
  projectId = project!.id;
});

afterEach(() => handle.close());

const add = (digit: number) =>
  repository.record({
    projectId,
    round: digit,
    commitSha: sha(digit),
    objectKey: `k${digit}`,
    createdAt: new Date(Date.UTC(2026, 7, 1, 0, digit)),
  });

test("records each commit once and tracks its upload", async () => {
  await add(1);
  await add(1);
  await repository.markUploaded(projectId, sha(1), 42);
  const [row, ...rest] = await repository.list(projectId);
  expect(rest).toEqual([]);
  expect(row).toMatchObject({ round: 1, status: "UPLOADED", bytes: 42, uploadedAt: expect.any(Date), prunedAt: null });
  expect(await repository.get(projectId, row!.id)).toEqual(row!);
  expect(await repository.get(crypto.randomUUID(), row!.id)).toBeUndefined();
});

test("offers only stored bundles for restore, newest first", async () => {
  for (const digit of [1, 2, 3, 4, 5]) await add(digit);
  for (const digit of [1, 2, 3]) await repository.markUploaded(projectId, sha(digit), 1);
  await repository.markFailed(projectId, sha(5));
  await handle.db.update(snapshots).set({ prunedAt: new Date() }).where(eq(snapshots.commitSha, sha(3)));
  expect((await repository.restorable(projectId)).map((row) => row.round)).toEqual([2, 1]);
  expect((await repository.list(projectId)).map((row) => row.round)).toEqual([5, 4, 3, 2, 1]);
});
