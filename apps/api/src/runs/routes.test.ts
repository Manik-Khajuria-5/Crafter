import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { events, messages, runs } from "@crafter/db";
import { eq } from "drizzle-orm";
import { createHarness, type Harness } from "../testing/harness";

let harness: Harness;
let projectId: string;

beforeEach(async () => {
  harness = await createHarness();
  projectId = (await harness.call("alice", "POST", "/projects", { name: "Todo" })).body.project.id;
});

afterEach(() => harness.close());

describe("runs routes", () => {
  test("create a run, record the prompt and enqueue a start job", async () => {
    const created = await harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "build a todo app" });
    expect(created.status).toBe(201);
    const run = created.body.run;
    expect(run).toMatchObject({ projectId, prompt: "build a todo app", status: "IN_PROGRESS" });
    expect(harness.queue.jobs).toEqual([{ runId: run.id, projectId, prompt: "build a todo app", kind: "start" }]);
    expect(await harness.db.select({ seq: events.seq, type: events.type }).from(events)).toEqual([{ seq: 1, type: "run_queued" }]);
    expect(await harness.db.select().from(messages)).toEqual([expect.objectContaining({ runId: run.id, role: "user", content: "build a todo app" })]);
    expect((await harness.call("alice", "GET", `/runs/${run.id}`)).body.run.id).toBe(run.id);
    expect((await harness.call("alice", "GET", `/projects/${projectId}/runs`)).body.runs).toHaveLength(1);
  });

  test("mark the run failed when the queue is down", async () => {
    harness.queue.failWith = new Error("redis down");
    const created = await harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "go" });
    expect(created.status).toBe(503);
    const [run] = (await harness.call("alice", "GET", `/projects/${projectId}/runs`)).body.runs;
    expect(run).toMatchObject({ status: "FAILED", error: "could not schedule the run" });
  });

  test("keep runs private to the project owner", async () => {
    const run = (await harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "go" })).body.run;
    expect((await harness.call("bob", "POST", `/projects/${projectId}/runs`, { prompt: "go" })).status).toBe(404);
    expect((await harness.call("bob", "GET", `/runs/${run.id}`)).status).toBe(404);
    expect((await harness.call("bob", "GET", `/projects/${projectId}/runs`)).status).toBe(404);
    expect((await harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "" })).status).toBe(400);
  });
});

describe("one live run per project", () => {
  test("reject a second run while one holds the project, allow it after release", async () => {
    const first = (await harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "one" })).body.run;
    const second = await harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "two" });
    expect(second.status).toBe(409);
    expect(second.body.error.message).toContain(first.id);
    await harness.lock.release(projectId, first.id);
    expect((await harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "two" })).status).toBe(201);
  });

  test("free the project when scheduling fails", async () => {
    harness.queue.failWith = new Error("redis down");
    await harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "one" });
    expect(await harness.lock.holder(projectId)).toBeNull();
  });
});

describe("stop and follow-up", () => {
  test("request a stop for an active run only", async () => {
    const run = (await harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "one" })).body.run;
    const stops: string[] = [];
    await harness.control.onStop(run.id, () => stops.push(run.id));
    expect((await harness.call("bob", "POST", `/runs/${run.id}/stop`)).status).toBe(404);
    expect((await harness.call("alice", "POST", `/runs/${run.id}/stop`)).status).toBe(202);
    expect(stops).toEqual([run.id]);
    await harness.db.update(runs).set({ status: "STOPPED" }).where(eq(runs.id, run.id));
    expect((await harness.call("alice", "POST", `/runs/${run.id}/stop`)).status).toBe(409);
  });

  test("queue later prompts on a project as follow-ups", async () => {
    const first = (await harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "one" })).body.run;
    await harness.lock.release(projectId, first.id);
    await harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "make it blue" });
    expect(harness.queue.jobs.map((job) => [job.kind, job.prompt])).toEqual([["start", "one"], ["followup", "make it blue"]]);
  });
});
