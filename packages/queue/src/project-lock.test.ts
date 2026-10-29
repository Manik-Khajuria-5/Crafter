import { describe, expect, test } from "bun:test";
import { MemoryProjectLock } from "./project-lock";

describe("MemoryProjectLock", () => {
  test("lets one run hold a project at a time", async () => {
    const lock = new MemoryProjectLock();
    expect(await lock.acquire("p1", "r1")).toBe(true);
    expect(await lock.acquire("p1", "r2")).toBe(false);
    expect(await lock.acquire("p2", "r2")).toBe(true);
    expect(await lock.holder("p1")).toBe("r1");
  });

  test("only the holder can refresh or release", async () => {
    const lock = new MemoryProjectLock();
    await lock.acquire("p1", "r1");
    expect(await lock.refresh("p1", "r2")).toBe(false);
    await lock.release("p1", "r2");
    expect(await lock.holder("p1")).toBe("r1");
    await lock.release("p1", "r1");
    expect(await lock.holder("p1")).toBeNull();
  });

  test("expires abandoned locks unless refreshed", async () => {
    let now = 0;
    const lock = new MemoryProjectLock(1_000, () => now);
    await lock.acquire("p1", "r1");
    now = 900;
    expect(await lock.refresh("p1", "r1")).toBe(true);
    now = 1_800;
    expect(await lock.holder("p1")).toBe("r1");
    now = 2_000;
    expect(await lock.acquire("p1", "r2")).toBe(true);
  });

  test("claim keeps or takes back a lock for the same run but never steals one", async () => {
    let now = 0;
    const lock = new MemoryProjectLock(1_000, () => now);
    await lock.acquire("p1", "r1");
    expect(await lock.claim("p1", "r2")).toBe(false);
    expect(await lock.claim("p1", "r1")).toBe(true);
    now = 2_500;
    expect(await lock.holder("p1")).toBeNull();
    expect(await lock.claim("p1", "r1")).toBe(true);
    expect(await lock.holder("p1")).toBe("r1");
    expect(await lock.acquire("p1", "r2")).toBe(false);
  });
});
