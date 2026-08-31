import { afterEach, beforeEach, expect, test } from "bun:test";
import { createSnapshotRepository } from "@crafter/db";
import { createHarness, type Harness } from "../testing/harness";

let harness: Harness;
let projectId: string;

const sha = (digit: number) => String(digit).repeat(40);

beforeEach(async () => {
  harness = await createHarness();
  projectId = (await harness.call("alice", "POST", "/projects", { name: "Todo" })).body.project.id;
  for (const digit of [1, 2, 3]) {
    const createdAt = new Date(Date.UTC(2026, 7, 1, 0, digit));
    const row = { projectId, round: 0, summary: `change ${digit}`, filesChanged: digit, commitSha: sha(digit), objectKey: `k${digit}`, createdAt };
    await createSnapshotRepository(harness.db).record(row);
  }
});

afterEach(() => harness.close());

const versions = async () => (await harness.call("alice", "GET", `/projects/${projectId}/versions`)).body.versions;

test("numbers versions from the oldest and hides storage details", async () => {
  const list = await versions();
  expect(list.map((item: { version: number; summary: string }) => [item.version, item.summary])).toEqual([[3, "change 3"], [2, "change 2"], [1, "change 1"]]);
  expect(list[0]).not.toHaveProperty("objectKey");
});

test("rewinding starts a run that holds the project", async () => {
  const target = (await versions())[2];
  const response = await harness.call("alice", "POST", `/projects/${projectId}/rewind`, { versionId: target.id });
  expect(response.status).toBe(201);
  expect(response.body.run).toMatchObject({ prompt: "Go back to version 1", status: "IN_PROGRESS" });
  expect(harness.queue.jobs).toEqual([
    { runId: response.body.run.id, projectId, prompt: "Go back to version 1", kind: "rewind", rewindTo: { commitSha: sha(1), version: 1 } },
  ]);
  expect((await harness.call("alice", "POST", `/projects/${projectId}/rewind`, { versionId: target.id })).status).toBe(409);
});

test("only the owner can see or rewind versions that exist", async () => {
  const [target] = await versions();
  expect((await harness.call("bob", "GET", `/projects/${projectId}/versions`)).status).toBe(404);
  expect((await harness.call("bob", "POST", `/projects/${projectId}/rewind`, { versionId: target.id })).status).toBe(404);
  expect((await harness.call("alice", "POST", `/projects/${projectId}/rewind`, { versionId: crypto.randomUUID() })).status).toBe(404);
});
