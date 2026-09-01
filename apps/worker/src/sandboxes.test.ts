import { beforeEach, describe, expect, test } from "bun:test";
import { FakeSandbox, ProjectRepo, SandboxGoneError, createBundle } from "@crafter/agents";
import { LocalSandbox } from "@crafter/agents/testing";
import type { Snapshot } from "@crafter/db";
import { createLogger } from "@crafter/shared";
import { MemoryObjectStore } from "@crafter/storage";
import { createRestorer } from "./restore";
import { openSandbox, type OpenSandboxDeps } from "./sandboxes";

const logger = createLogger("sandboxes-test", { level: "silent" });
const owner = { projectId: "p1", runId: "r1" };

let saved: string[];
let waits: number[];

beforeEach(() => {
  saved = [];
  waits = [];
});

const deps = (connect: OpenSandboxDeps["sandboxes"]["connect"], fresh = new FakeSandbox({}, "fresh")): OpenSandboxDeps => ({
  projects: { sandboxState: async () => ({ sandboxId: "old" }), saveSandbox: async (_project, id) => void saved.push(id) },
  sandboxes: { connect, create: async () => fresh },
  logger,
  sleep: async (ms) => void waits.push(ms),
});

describe("openSandbox", () => {
  test("rides out brief connection errors without replacing the sandbox", async () => {
    let calls = 0;
    const live = new FakeSandbox({}, "old");
    const connect = async () => {
      calls += 1;
      if (calls < 3) throw new Error("502");
      return live;
    };
    expect(await openSandbox(owner, deps(connect))).toBe(live);
    expect(waits).toEqual([1_000, 2_000]);
    expect(saved).toEqual([]);
  });

  test("gives up instead of forking the project when the provider stays down", async () => {
    await expect(openSandbox(owner, deps(() => Promise.reject(new Error("502"))))).rejects.toThrow("502");
    expect(saved).toEqual([]);
  });

  test("replaces a sandbox that is really gone at once", async () => {
    const sandbox = await openSandbox(owner, deps(() => Promise.reject(new SandboxGoneError("old"))));
    expect(sandbox.id).toBe("fresh");
    expect(waits).toEqual([]);
    expect(saved).toEqual(["fresh"]);
  });
});

test("restore falls back to an older bundle when the newest is damaged", async () => {
  const source = await LocalSandbox.create({ "package.json": "{}", "a.ts": "good" });
  const target = await LocalSandbox.create({ "package.json": "{}" });
  try {
    const repo = new ProjectRepo(source);
    await repo.ensure();
    const sha = (await repo.head())!;
    const objects = new MemoryObjectStore();
    await objects.put("good", (await createBundle(source, sha)).bytes);
    await objects.put("bad", new Uint8Array([1, 2, 3]));
    const row = (objectKey: string) => ({ objectKey, commitSha: sha, round: 0 }) as Snapshot;
    const restorer = (...keys: string[]) => createRestorer({ snapshots: { restorable: async () => keys.map(row) }, objects, logger });
    expect(await restorer("bad", "missing", "good")("p1", target)).toBe(true);
    expect(await target.readFile("a.ts")).toBe("good");
    await expect(restorer("bad", "missing")("p1", target)).rejects.toThrow("git restore failed");
    expect(await restorer()("p1", target)).toBe(false);
  } finally {
    await source.kill();
    await target.kill();
  }
});
