import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createPublicationRepository, runs } from "@crafter/db";
import { createHarness, type Harness } from "../testing/harness";

let harness: Harness;
let projectId: string;

const newProject = async (name: string) => {
  const { id } = (await harness.call("alice", "POST", "/projects", { name })).body.project;
  await harness.db.insert(runs).values({ projectId: id, prompt: "go", status: "COMPLETED", rounds: 1 });
  return id as string;
};

const finish = async (url: string) => {
  const job = harness.publishJobs.at(-1)!;
  await createPublicationRepository(harness.db).succeed(job.operationId, { url, deploymentId: "d1" });
};

const publish = (id: string, body: object = {}, as: "alice" | "bob" = "alice") => harness.call(as, "POST", `/projects/${id}/publish`, body);

beforeEach(async () => {
  harness = await createHarness();
  projectId = await newProject("Habit Tracker");
});

afterEach(() => harness.close());

describe("publishing", () => {
  test("suggests a name, queues the work and reports progress", async () => {
    expect((await harness.call("alice", "GET", `/projects/${projectId}/publication`)).body).toEqual({ publication: null, suggestedSlug: "habit-tracker" });
    const started = await publish(projectId);
    expect(started.status).toBe(202);
    expect(started.body.publication).toMatchObject({ slug: "habit-tracker", action: "publish", status: "PENDING", url: null });
    expect(started.body.publication).not.toHaveProperty("operationId");
    expect(harness.publishJobs).toEqual([{ projectId, operationId: expect.any(String) }]);
    expect((await publish(projectId)).status).toBe(409);
  });

  test("offers another name when the plain one is taken", async () => {
    await publish(projectId);
    const twin = await newProject("Habit tracker");
    expect((await publish(twin, { slug: "habit-tracker" })).body.error.message).toContain("already taken");
    expect((await publish(twin)).body.publication.slug).toBe(`habit-tracker-${twin.slice(0, 6)}`);
  });

  test("refuses bad names, strangers, unbuilt projects and running builds", async () => {
    expect((await publish(projectId, { slug: "admin" })).status).toBe(400);
    expect((await publish(projectId, {}, "bob")).status).toBe(404);
    const empty = (await harness.call("alice", "POST", "/projects", { name: "Empty" })).body.project.id;
    expect((await publish(empty)).body.error.message).toContain("build something");
    await harness.lock.acquire(projectId, "run-1");
    expect((await publish(projectId)).body.error.message).toContain("current build");
    expect(harness.publishJobs).toEqual([]);
  });

  test("a live project must go offline before it can be deleted", async () => {
    expect((await harness.call("alice", "POST", `/projects/${projectId}/unpublish`)).status).toBe(409);
    await publish(projectId);
    await finish("https://habit-tracker.test");
    expect((await harness.call("alice", "DELETE", `/projects/${projectId}`)).status).toBe(409);
    const stopping = await harness.call("alice", "POST", `/projects/${projectId}/unpublish`);
    expect(stopping.body.publication).toMatchObject({ action: "unpublish", status: "PENDING", url: "https://habit-tracker.test" });
    await createPublicationRepository(harness.db).succeed(harness.publishJobs.at(-1)!.operationId, null);
    expect((await harness.call("alice", "DELETE", `/projects/${projectId}`)).status).toBe(204);
  });
});
