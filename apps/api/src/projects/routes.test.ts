import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHarness, type Harness } from "../testing/harness";

let harness: Harness;

beforeEach(async () => {
  harness = await createHarness();
});

afterEach(() => harness.close());

const createProject = async (name = "Todo app") => (await harness.call("alice", "POST", "/projects", { name })).body.project;

describe("projects routes", () => {
  test("require a session", async () => {
    expect((await harness.call(null, "GET", "/projects")).status).toBe(401);
    expect((await harness.call(null, "POST", "/projects", { name: "x" })).status).toBe(401);
  });

  test("create and list projects newest first", async () => {
    const created = await harness.call("alice", "POST", "/projects", { name: "First", description: "a todo list" });
    expect(created.status).toBe(201);
    expect(created.body.project).toMatchObject({ name: "First", description: "a todo list", ownerId: "user-alice", starred: false });
    await Bun.sleep(5);
    await createProject("Second");
    const listed = await harness.call("alice", "GET", "/projects");
    expect(listed.body.projects.map((project: { name: string }) => project.name)).toEqual(["Second", "First"]);
  });

  test("validate input", async () => {
    expect((await harness.call("alice", "POST", "/projects", { name: "" })).status).toBe(400);
    expect((await harness.call("alice", "GET", "/projects/not-a-uuid")).status).toBe(400);
    const project = await createProject();
    expect((await harness.call("alice", "PATCH", `/projects/${project.id}`, { starred: "yes" })).status).toBe(400);
  });

  test("update fields partially and keep the rest", async () => {
    const project = await createProject();
    const starred = await harness.call("alice", "PATCH", `/projects/${project.id}`, { starred: true });
    expect(starred.body.project).toMatchObject({ name: "Todo app", starred: true });
    const renamed = await harness.call("alice", "PATCH", `/projects/${project.id}`, { name: "Tasks", description: null });
    expect(renamed.body.project).toMatchObject({ name: "Tasks", description: null, starred: true });
    expect((await harness.call("alice", "PATCH", `/projects/${project.id}`, {})).body.project.name).toBe("Tasks");
  });

  test("delete a project once", async () => {
    const project = await createProject();
    expect((await harness.call("alice", "DELETE", `/projects/${project.id}`)).status).toBe(204);
    expect((await harness.call("alice", "GET", `/projects/${project.id}`)).status).toBe(404);
    expect((await harness.call("alice", "DELETE", `/projects/${project.id}`)).status).toBe(404);
  });

  test("hide other owners' projects", async () => {
    const project = await createProject();
    expect((await harness.call("bob", "GET", "/projects")).body.projects).toEqual([]);
    expect((await harness.call("bob", "GET", `/projects/${project.id}`)).status).toBe(404);
    expect((await harness.call("bob", "PATCH", `/projects/${project.id}`, { name: "mine" })).status).toBe(404);
    expect((await harness.call("bob", "DELETE", `/projects/${project.id}`)).status).toBe(404);
    expect((await harness.call("alice", "GET", `/projects/${project.id}`)).body.project.name).toBe("Todo app");
  });
});
