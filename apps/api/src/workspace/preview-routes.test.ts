import { projects } from "@crafter/db";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { createHarness, type Harness } from "../testing/harness";
import { MemoryWorkspaces } from "./gateway";

let harness: Harness;
let workspaces: MemoryWorkspaces;

beforeEach(async () => {
  workspaces = new MemoryWorkspaces();
  workspaces.put("sbx-1", {});
  harness = await createHarness({ workspaces });
});

afterEach(() => harness.close());

async function project(sandboxId: string | null = "sbx-1") {
  const { body } = await harness.call("alice", "POST", "/projects", { name: "Todo" });
  await harness.db.update(projects).set({ sandboxId }).where(eq(projects.id, body.project.id));
  return body.project.id as string;
}

describe("preview routes", () => {
  test("report the dev server state and log", async () => {
    workspaces.previews.set("sbx-1", { running: false, url: "https://5173-sbx-1.test", log: "Error: Cannot find module" });
    const id = await project();
    const response = await harness.call("alice", "GET", `/projects/${id}/preview`);
    expect(response.body.preview).toEqual({ running: false, url: "https://5173-sbx-1.test", log: "Error: Cannot find module" });
  });

  test("restart the dev server and remember the url", async () => {
    const id = await project();
    const response = await harness.call("alice", "POST", `/projects/${id}/preview/restart`);
    expect(response.status).toBe(200);
    expect(response.body.preview).toMatchObject({ running: true, url: "https://5173-sbx-1.test" });
    expect((await harness.call("alice", "GET", `/projects/${id}`)).body.project.previewUrl).toBe("https://5173-sbx-1.test");
  });

  test("refuse to restart while a build holds the project", async () => {
    const id = await project();
    await harness.lock.acquire(id, "run-1");
    expect((await harness.call("alice", "POST", `/projects/${id}/preview/restart`)).status).toBe(409);
    expect(workspaces.restarts).toBe(0);
  });

  test("need a sandbox and an owner", async () => {
    const empty = await project(null);
    expect((await harness.call("alice", "POST", `/projects/${empty}/preview/restart`)).body.error.code).toBe("no_workspace");
    const id = await project();
    expect((await harness.call("bob", "GET", `/projects/${id}/preview`)).status).toBe(404);
  });
});
