import { afterEach, beforeEach, expect, test } from "bun:test";
import { FakeSandbox } from "@crafter/agents";
import { deletedProjects } from "@crafter/db";
import { createLogger } from "@crafter/shared";
import { MemoryObjectStore, bundleKey } from "@crafter/storage";
import { createHarness, type Harness } from "@crafter/api/testing";
import { purgeDeleted } from "./purge";

const logger = createLogger("purge-test", { level: "silent" });
let harness: Harness;

beforeEach(async () => {
  harness = await createHarness();
});

afterEach(() => harness.close());

test("stops the sandbox of a deleted project at once and removes its files later", async () => {
  const [gone, kept] = await Promise.all(["Gone", "Kept"].map(async (name) => (await harness.call("alice", "POST", "/projects", { name })).body.project.id as string));
  const objects = new MemoryObjectStore();
  for (const id of [gone!, kept!]) await objects.put(bundleKey(id, "a"), new Uint8Array(1));
  await harness.call("alice", "DELETE", `/projects/${gone}`);
  await harness.db.update(deletedProjects).set({ sandboxId: "sbx" });

  const opened: string[] = [];
  const sandboxes = { connect: async (id: string) => (opened.push(id), new FakeSandbox()) };
  expect(await purgeDeleted({ db: harness.db, sandboxes, objects, logger })).toEqual({ sandboxes: 1, projects: 0, failed: 0 });
  expect(opened).toEqual(["sbx"]);
  expect(objects.objects.size).toBe(2);

  const now = () => Date.now() + 2 * 60 * 60_000;
  objects.failWith = new Error("storage is down");
  expect(await purgeDeleted({ db: harness.db, sandboxes, objects, logger, now })).toMatchObject({ projects: 0, failed: 1 });
  objects.failWith = undefined;
  expect(await purgeDeleted({ db: harness.db, sandboxes, objects, logger, now })).toEqual({ sandboxes: 0, projects: 1, failed: 0 });
  expect([...objects.objects.keys()]).toEqual([bundleKey(kept!, "a")]);
  expect(await harness.db.select().from(deletedProjects)).toEqual([]);
});
