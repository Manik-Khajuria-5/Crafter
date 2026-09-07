import { afterEach, beforeEach, expect, test } from "bun:test";
import { appendRunEvent } from "@crafter/db";
import { readMessages, createHarness, type Harness } from "../testing/harness";

let harness: Harness;
let projectId: string;
let runId: string;

const questions = [{ id: "q1", question: "What do you sell?" }, { id: "q2", question: "Who buys it?" }];

beforeEach(async () => {
  harness = await createHarness();
  projectId = (await harness.call("alice", "POST", "/projects", { name: "Shop" })).body.project.id;
  runId = (await harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "a shop" })).body.run.id;
  await appendRunEvent(harness.db, runId, { type: "clarification_needed", questions });
  await harness.lock.release(projectId, runId);
});

afterEach(() => harness.close());

const answer = (answers: unknown[], as: "alice" | "bob" = "alice") => harness.call(as, "POST", `/runs/${runId}/continue`, { answers });
const status = async () => (await harness.call("alice", "GET", `/runs/${runId}`)).body.run.status;

test("answers resume the same run and reach the stream", async () => {
  expect((await answer([{ questionId: "q1", answer: " Books " }, { questionId: "q2", answer: "  " }])).status).toBe(202);
  expect(harness.queue.jobs.at(-1)).toEqual({
    runId,
    projectId,
    prompt: "a shop",
    kind: "continue",
    answers: [{ questionId: "q1", question: "What do you sell?", answer: "Books" }],
    turn: 2,
  });
  expect(await status()).toBe("IN_PROGRESS");
  expect(await harness.lock.holder(projectId)).toBe(runId);
  const stream = await harness.app.handle(new Request(`http://api.test/runs/${runId}/events`, { headers: { authorization: "Bearer alice" } }));
  expect((await readMessages(stream, 2)).at(-1)!.message.event.type).toBe("run_resumed");
});

test("only one answer wins, and only for the owner's paused run", async () => {
  expect((await answer([], "bob")).status).toBe(404);
  expect((await answer([{ questionId: "q9", answer: "x" }])).status).toBe(400);
  const results = await Promise.all([answer([]), answer([])]);
  expect(results.map((result) => result.status).sort()).toEqual([202, 409]);
  expect(harness.queue.jobs.filter((job) => job.kind === "continue")).toHaveLength(1);
  expect((await answer([])).status).toBe(409);
});

test("a queue outage leaves the questions open", async () => {
  harness.queue.failWith = new Error("redis down");
  expect((await answer([])).status).toBe(503);
  expect(await status()).toBe("CLARIFICATION_NEEDED");
  expect(await harness.lock.holder(projectId)).toBeNull();
  harness.queue.failWith = undefined;
  expect((await answer([])).status).toBe(202);
});

test("a paused run blocks new prompts until it is stopped", async () => {
  const prompt = () => harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "something else" });
  expect((await prompt()).body.error.message).toContain("waiting for your answer");
  expect(await harness.lock.holder(projectId)).toBeNull();
  expect((await harness.call("alice", "POST", `/runs/${runId}/stop`)).status).toBe(202);
  expect(await status()).toBe("STOPPED");
  expect((await prompt()).status).toBe(201);
});
