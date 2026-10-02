import { afterEach, beforeEach, expect, test } from "bun:test";
import type { DbHandle } from "../client";
import { projects, users } from "../schema";
import { createTestDb } from "../testing";
import { OPERATION_TIMEOUT_MS, createPublicationRepository, type PublicationRepository } from "./publications";

let handle: DbHandle;
let repository: PublicationRepository;
let first: string;
let second: string;

beforeEach(async () => {
  handle = await createTestDb();
  repository = createPublicationRepository(handle.db);
  await handle.db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
  const rows = await handle.db.insert(projects).values([{ ownerId: "u1", name: "P" }, { ownerId: "u1", name: "Q" }]).returning();
  [first, second] = rows.map(({ id }) => id) as [string, string];
});

afterEach(() => handle.close());

async function start(projectId: string, slug: string, now?: Date) {
  const result = await repository.begin(projectId, "publish", slug, now);
  if (!result.ok) throw new Error(result.reason);
  return result.publication;
}

test("a name belongs to one project, even while it is only live under the old name", async () => {
  const { operationId } = await start(first, "alpha");
  expect(await repository.begin(second, "publish", "alpha")).toEqual({ ok: false, reason: "taken" });
  await repository.succeed(operationId, { url: "https://alpha.test", deploymentId: "d1" });
  await start(first, "beta");
  expect(await repository.get(first)).toMatchObject({ slug: "beta", liveSlug: "alpha", url: "https://alpha.test", status: "PENDING" });
  expect(await repository.begin(second, "publish", "alpha")).toEqual({ ok: false, reason: "taken" });
});

test("one operation runs at a time unless it was abandoned", async () => {
  const stale = await start(first, "alpha", new Date(Date.now() - OPERATION_TIMEOUT_MS - 1_000));
  const fresh = await start(first, "alpha");
  expect(await repository.begin(first, "unpublish", "alpha")).toEqual({ ok: false, reason: "busy" });
  expect(await repository.succeed(stale.operationId, null)).toBe(false);
  await repository.fail(fresh.operationId, "build failed");
  expect(await repository.get(first)).toMatchObject({ status: "FAILED", error: "build failed" });
});
