import { afterEach, beforeEach, expect, test } from "bun:test";
import { ProjectRepo } from "@crafter/agents";
import { LocalSandbox } from "@crafter/agents/testing";
import type { NewSnapshot } from "@crafter/db";
import { createLogger, type SnapshotJob } from "@crafter/shared";
import { MemoryObjectStore } from "@crafter/storage";
import { processSnapshot, snapshotRounds } from "./snapshots";

const logger = createLogger("snapshots-test", { level: "silent" });
const run = { runId: crypto.randomUUID(), projectId: crypto.randomUUID(), prompt: "go", kind: "start" as const };

let sandbox: LocalSandbox;

beforeEach(async () => {
  sandbox = await LocalSandbox.create({ "src/App.tsx": "one" });
});

afterEach(() => sandbox.kill());

test("uploads a bundle for the round's commit", async () => {
  const repo = new ProjectRepo(sandbox);
  await repo.ensure();
  const commitSha = (await repo.head())!;
  const objects = new MemoryObjectStore();
  const uploaded: unknown[] = [];
  const snapshots = { markUploaded: async (...args: unknown[]) => void uploaded.push(args), markFailed: async () => undefined };
  await processSnapshot({ ...run, sandboxId: "local", round: 0, commitSha }, { sandboxes: { connect: async () => sandbox }, objects, snapshots, logger });
  const bytes = await objects.get(`projects/${run.projectId}/${commitSha}.bundle`);
  expect(new TextDecoder().decode(bytes.slice(0, 16))).toContain("git bundle");
  expect(uploaded).toEqual([[run.projectId, commitSha, bytes.length]]);
});

test("schedules only rounds that committed and never throws into the build", async () => {
  const jobs: SnapshotJob[] = [];
  const rows: NewSnapshot[] = [];
  const snapshots = { record: async (row: NewSnapshot) => void rows.push(row) };
  const schedule = snapshotRounds(run, { snapshots, queue: { enqueue: async (job) => void jobs.push(job) }, logger });
  await schedule({ round: 0, summary: "", filesChanged: 0 }, "sbx");
  await schedule({ round: 1, summary: "x", filesChanged: 1, commitSha: "b".repeat(40) }, "sbx");
  expect(jobs).toEqual([{ projectId: run.projectId, runId: run.runId, sandboxId: "sbx", round: 1, commitSha: "b".repeat(40) }]);
  expect(rows).toEqual([expect.objectContaining({ round: 1, summary: "x", filesChanged: 1, objectKey: `projects/${run.projectId}/${"b".repeat(40)}.bundle` })]);
  const broken = snapshotRounds(run, { snapshots, queue: { enqueue: async () => Promise.reject(new Error("redis down")) }, logger });
  await broken({ round: 2, summary: "", filesChanged: 1, commitSha: "c".repeat(40) }, "sbx");
});
