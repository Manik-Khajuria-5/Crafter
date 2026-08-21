import { projects } from "@crafter/db";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { createHarness, type Harness } from "../testing/harness";
import { parseListing } from "./e2b";
import { MemoryWorkspaces, cleanPath } from "./gateway";

let harness: Harness;
let workspaces: MemoryWorkspaces;

beforeEach(async () => {
  workspaces = new MemoryWorkspaces();
  harness = await createHarness({ workspaces });
});

afterEach(() => harness.close());

async function projectWithSandbox(sandboxId: string | null = "sbx-1") {
  const { body } = await harness.call("alice", "POST", "/projects", { name: "Todo" });
  await harness.db.update(projects).set({ sandboxId }).where(eq(projects.id, body.project.id));
  return body.project.id as string;
}

describe("workspace routes", () => {
  test("list project files", async () => {
    workspaces.put("sbx-1", { "src/App.tsx": "export default 1", "index.html": "<div>" });
    const id = await projectWithSandbox();
    const response = await harness.call("alice", "GET", `/projects/${id}/files`);
    expect(response.status).toBe(200);
    expect(response.body.files).toEqual([
      { path: "index.html", size: 5 },
      { path: "src/App.tsx", size: 16 },
    ]);
  });

  test("read a file by relative path", async () => {
    workspaces.put("sbx-1", { "src/App.tsx": "export default 1" });
    const id = await projectWithSandbox();
    const response = await harness.call("alice", "GET", `/projects/${id}/files/content?path=src/App.tsx`);
    expect(response.body).toEqual({ path: "src/App.tsx", content: "export default 1" });
    expect((await harness.call("alice", "GET", `/projects/${id}/files/content?path=src/missing.ts`)).status).toBe(404);
    expect((await harness.call("alice", "GET", `/projects/${id}/files/content?path=../etc/passwd`)).status).toBe(400);
  });

  test("return working tree and per commit diffs", async () => {
    workspaces.put("sbx-1", {});
    workspaces.diffs.set("sbx-1:working", "diff --git a/a.ts b/a.ts");
    workspaces.diffs.set("sbx-1:abc1234", "diff --git a/b.ts b/b.ts");
    const id = await projectWithSandbox();
    expect((await harness.call("alice", "GET", `/projects/${id}/files/diff`)).body.diff).toBe("diff --git a/a.ts b/a.ts");
    expect((await harness.call("alice", "GET", `/projects/${id}/files/diff?commit=abc1234`)).body.diff).toBe("diff --git a/b.ts b/b.ts");
    expect((await harness.call("alice", "GET", `/projects/${id}/files/diff?commit=HEAD;rm`)).status).toBe(400);
  });

  test("explain when there is no sandbox or it is gone", async () => {
    const empty = await projectWithSandbox(null);
    expect((await harness.call("alice", "GET", `/projects/${empty}/files`)).body.error.code).toBe("no_workspace");
    const gone = await projectWithSandbox("sbx-expired");
    const response = await harness.call("alice", "GET", `/projects/${gone}/files`);
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("workspace_unavailable");
  });

  test("hide other users' projects", async () => {
    workspaces.put("sbx-1", { "a.ts": "" });
    const id = await projectWithSandbox();
    expect((await harness.call("bob", "GET", `/projects/${id}/files`)).status).toBe(404);
    expect((await harness.call(null, "GET", `/projects/${id}/files`)).status).toBe(401);
  });
});

test("cleanPath keeps paths inside the project", () => {
  expect(cleanPath("src//App.tsx")).toBe("src/App.tsx");
  expect(cleanPath("src/../index.html")).toBe("index.html");
  expect(cleanPath("/etc/passwd")).toBeUndefined();
  expect(cleanPath("..")).toBeUndefined();
  expect(cleanPath("a/../../b")).toBeUndefined();
});

test("parseListing reads git and stat output", () => {
  expect(parseListing("12 src/my file.ts\n3 a.ts\n")).toEqual([
    { size: 3, path: "a.ts" },
    { size: 12, path: "src/my file.ts" },
  ]);
});
