import { afterEach, beforeEach, expect, test } from "bun:test";
import { FakeSandbox } from "@crafter/agents";
import { createPublicationRepository, projects, users, type DbHandle, type PublicationAction, type PublicationRepository } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { MemorySiteHost } from "@crafter/deploy";
import { MemoryProjectLock } from "@crafter/queue";
import { createLogger } from "@crafter/shared";
import { processPublish, type PublishDeps } from "./publish";
import { createProjectStore } from "./stores";

const ok = (stdout = "") => ({ exitCode: 0, stdout, stderr: "" });

let handle: DbHandle;
let publications: PublicationRepository;
let host: MemorySiteHost;
let sandbox: FakeSandbox;
let deps: PublishDeps;
let projectId: string;

beforeEach(async () => {
  handle = await createTestDb();
  publications = createPublicationRepository(handle.db);
  host = new MemorySiteHost();
  sandbox = new FakeSandbox({ "dist/index.html": "hello" }, "sbx").onExec("find dist", ok("5 index.html\n"));
  await handle.db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
  const [project] = await handle.db.insert(projects).values({ ownerId: "u1", name: "P", sandboxId: "sbx" }).returning();
  projectId = project!.id;
  deps = {
    publications,
    host,
    projects: createProjectStore(handle.db),
    sandboxes: { connect: async () => sandbox, create: async () => sandbox },
    lock: new MemoryProjectLock(),
    logger: createLogger("publish-test", { level: "silent" }),
  };
});

afterEach(() => handle.close());

async function run(action: PublicationAction, slug: string, overrides: Partial<PublishDeps> = {}) {
  const started = await publications.begin(projectId, action, slug);
  if (!started.ok) throw new Error(started.reason);
  await processPublish({ projectId, operationId: started.publication.operationId }, { ...deps, ...overrides });
  return (await publications.get(projectId))!;
}

test("publishes, moves to a new name and goes offline", async () => {
  sandbox.onExec("npx vite build", ok());
  expect(await run("publish", "alpha")).toMatchObject({ status: "SUCCEEDED", url: "https://alpha.sites.test", deploymentId: "dpl_1" });
  expect(await run("publish", "beta")).toMatchObject({ liveSlug: "beta", deploymentId: "dpl_2" });
  expect([...host.sites.keys()]).toEqual(["beta"]);
  expect(host.discarded).toEqual(["dpl_1"]);
  expect(await run("unpublish", "beta")).toMatchObject({ status: "SUCCEEDED", url: null, liveSlug: null });
  expect(host.sites.size).toBe(0);
  expect(host.discarded).toEqual(["dpl_1", "dpl_2"]);
  expect(await deps.lock.holder(projectId)).toBeNull();
});

test("a failed build leaves the live site alone and keeps the log", async () => {
  let broken = false;
  sandbox.onExec("npx vite build", () => (broken ? { exitCode: 1, stdout: "", stderr: "Unexpected token" } : ok()));
  await run("publish", "alpha");
  broken = true;
  const failed = await run("publish", "alpha");
  expect(failed).toMatchObject({ status: "FAILED", url: "https://alpha.sites.test", deploymentId: "dpl_1" });
  expect(failed.error).toContain("Unexpected token");
  expect(host.sites.has("alpha")).toBe(true);
});

test("gives up cleanly without a host or while a build holds the project", async () => {
  expect((await run("publish", "alpha", { host: undefined })).error).toContain("not configured");
  await deps.lock.acquire(projectId, "run-1");
  expect((await run("publish", "alpha")).error).toContain("a build started");
  expect(await deps.lock.holder(projectId)).toBe("run-1");
});

test("ignores a job that a newer operation replaced", async () => {
  await run("publish", "alpha", { host: undefined });
  await processPublish({ projectId, operationId: crypto.randomUUID() }, deps);
  expect(host.sites.size).toBe(0);
});
