import { expect, test } from "bun:test";
import { MemoryProjectLock } from "@crafter/queue";
import { createLogger } from "@crafter/shared";
import { holdProjectLock } from "./lock";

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
