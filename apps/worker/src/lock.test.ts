import { expect, test } from "bun:test";
import { MemoryProjectLock } from "@crafter/queue";
import { createLogger } from "@crafter/shared";
import { claimProjectLock, holdProjectLock } from "./lock";

test("holdProjectLock keeps the lock alive while running and frees it after", async () => {
  let now = 0;
  const lock = new MemoryProjectLock(50, () => now);
  await lock.acquire("p1", "r1");
  const held = holdProjectLock(lock, "p1", "r1", createLogger("t", { level: "silent" }), 5);
  now = 40;
  await Bun.sleep(15);
  now = 80;
  expect(await lock.holder("p1")).toBe("r1");
  await held.release();
  expect(await lock.holder("p1")).toBeNull();
});

test("claimProjectLock takes back a lock that expired while the job waited in the queue", async () => {
  let now = 0;
  const lock = new MemoryProjectLock(50, () => now);
  await lock.acquire("p1", "r1");
  now = 120;
  const held = await claimProjectLock(lock, "p1", "r1", createLogger("t", { level: "silent" }), 5);
  expect(held).toBeDefined();
  expect(await lock.acquire("p1", "r2")).toBe(false);
  await held?.release();
  expect(await lock.holder("p1")).toBeNull();
});

test("claimProjectLock refuses a project that another run is working on", async () => {
  const lock = new MemoryProjectLock();
  await lock.acquire("p1", "r2");
  expect(await claimProjectLock(lock, "p1", "r1", createLogger("t", { level: "silent" }))).toBeUndefined();
  expect(await lock.holder("p1")).toBe("r2");
});
