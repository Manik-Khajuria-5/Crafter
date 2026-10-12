import { afterAll, beforeAll, expect, test } from "bun:test";
import { createHarness, type Harness } from "../testing/harness";

let harness: Harness;
let routes: [method: string, path: string, body?: unknown][];

beforeAll(async () => {
  harness = await createHarness();
  const { id } = (await harness.call("alice", "POST", "/projects", { name: "Private" })).body.project;
  const { id: runId } = (await harness.call("alice", "POST", `/projects/${id}/runs`, { prompt: "go" })).body.run;
  const other = crypto.randomUUID();
  routes = [
    ["GET", `/projects/${id}`],
    ["PATCH", `/projects/${id}`, { name: "Stolen" }],
    ["DELETE", `/projects/${id}`],
    ["GET", `/projects/${id}/runs`],
    ["POST", `/projects/${id}/runs`, { prompt: "go" }],
    ["GET", `/projects/${id}/versions`],
    ["POST", `/projects/${id}/rewind`, { versionId: other }],
    ["GET", `/projects/${id}/files`],
    ["GET", `/projects/${id}/files/content?path=a`],
    ["GET", `/projects/${id}/files/diff`],
    ["GET", `/projects/${id}/preview`],
    ["POST", `/projects/${id}/preview/restart`],
    ["GET", `/projects/${id}/publication`],
    ["POST", `/projects/${id}/publish`, {}],
    ["POST", `/projects/${id}/unpublish`],
    ["GET", `/runs/${runId}`],
    ["GET", `/runs/${runId}/events`],
    ["POST", `/runs/${runId}/stop`],
    ["POST", `/runs/${runId}/continue`, {}],
    ["GET", `/runs/${runId}/designs/${other}`],
  ];
});

afterAll(() => harness.close());

test("every project and run route is closed to strangers and signed-out visitors", async () => {
  for (const [method, path, body] of routes) {
    expect([method, path, (await harness.call("bob", method, path, body)).status]).toEqual([method, path, 404]);
    expect([method, path, (await harness.call(null, method, path, body)).status]).toEqual([method, path, 401]);
  }
  expect((await harness.call("alice", "GET", "/projects")).body.projects).toEqual([expect.objectContaining({ name: "Private" })]);
});

test("a prompt made only of hidden characters is refused", async () => {
  const { id } = (await harness.call("alice", "POST", "/projects", { name: "Empty" })).body.project;
  const hidden = String.fromCodePoint(0x200b, 0x202e);
  expect((await harness.call("alice", "POST", `/projects/${id}/runs`, { prompt: hidden })).status).toBe(400);
  await harness.call("alice", "POST", `/projects/${id}/runs`, { prompt: `Build ${hidden}it` });
  expect(harness.queue.jobs.at(-1)?.prompt).toBe("Build it");
});
