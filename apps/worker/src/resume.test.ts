import { afterEach, beforeEach, expect, test } from "bun:test";
import { FakeProvider, INTERRUPTED_TOOL_CALL, SandboxGoneError, callTool, say, type ModelRole } from "@crafter/agents";
import { LocalSandbox, gateProvider } from "@crafter/agents/testing";
import { createSnapshotRepository, projects, runs, users, type DbHandle, type SnapshotRepository } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { createLogger, type AgentEvent, type RunJob, type SnapshotJob } from "@crafter/shared";
import { MemoryObjectStore } from "@crafter/storage";
import { processRun, type SandboxProvider } from "./process-run";
import { createRestorer } from "./restore";
import { processSnapshot, snapshotRounds } from "./snapshots";
import { createProjectStore } from "./stores";

const logger = createLogger("resume-test", { level: "silent" });
const ok = (stdout = "") => ({ exitCode: 0, stdout, stderr: "" });
const stubs = [
  { match: /^test -f/, result: ok() },
  { match: /^curl/, result: ok("200") },
  { match: /^tail/, result: ok() },
  { match: /^npx tsc/, result: ok() },
  { match: /^npm install/, result: ok() },
];

let handle: DbHandle;
let snapshots: SnapshotRepository;
let objects: MemoryObjectStore;
let projectId: string;
let boxes: Map<string, LocalSandbox>;

beforeEach(async () => {
  handle = await createTestDb();
  snapshots = createSnapshotRepository(handle.db);
  objects = new MemoryObjectStore();
  boxes = new Map();
  await handle.db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
  const [project] = await handle.db.insert(projects).values({ ownerId: "u1", name: "P" }).returning();
  projectId = project!.id;
});

afterEach(async () => {
  for (const box of boxes.values()) await box.kill();
  await handle.close();
});

const alive = (id: string) => {
  const box = boxes.get(id);
  if (!box || box.killed) throw new SandboxGoneError(id);
  return box;
};

const sandboxes: SandboxProvider = {
  async create() {
    const box = await LocalSandbox.create({ "package.json": "{}", "src/App.tsx": "template" }, { id: `sbx-${boxes.size + 1}`, stubs });
    boxes.set(box.id, box);
    return box;
  },
  connect: async (id) => alive(id),
};

const registryFor = (provider: FakeProvider) => ({
  forRole: (role: ModelRole) => ({ provider: "fake", model: "fake", maxTokens: 1000, llm: role === "triage" ? gateProvider() : provider }),
});

async function retry(job: RunJob, provider: FakeProvider) {
  const events: AgentEvent[] = [];
  const registry = registryFor(provider);
  await processRun(job, { projects: createProjectStore(handle.db), sandboxes, registry, onEvent: (event) => void events.push(event), logger });
  return events;
}

async function run(prompt: string, provider: FakeProvider, kind: RunJob["kind"] = "start", extra: Partial<RunJob> = {}) {
  const [row] = await handle.db.insert(runs).values({ projectId, prompt }).returning();
  const job: RunJob = { runId: row!.id, projectId, prompt, kind, ...extra };
  const uploads: SnapshotJob[] = [];
  const events: AgentEvent[] = [];
  await processRun(job, {
    projects: createProjectStore(handle.db),
    sandboxes,
    restore: createRestorer({ snapshots, objects, logger }),
    registry: registryFor(provider),
    onEvent: (event) => void events.push(event),
    onRound: snapshotRounds(job, { snapshots, queue: { enqueue: async (upload) => void uploads.push(upload) }, logger }),
    logger,
  });
  for (const upload of uploads) await processSnapshot(upload, { sandboxes, objects, snapshots, logger });
  return events;
}

const write = (path: string, content: string) => new FakeProvider([callTool("t1", "write_file", { path, content }), say("Done.")]);

test("a follow-up continues from the last snapshot after the sandbox dies", async () => {
  await run("a counter", write("src/App.tsx", "counter"));
  await alive("sbx-1").kill();
  const events = await run("add a title", write("src/Title.tsx", "title"), "followup");
  expect(events.at(-1)!.type).toBe("run_completed");
  expect(await alive("sbx-2").readFile("src/App.tsx")).toBe("counter");
  expect(await alive("sbx-2").readFile("src/Title.tsx")).toBe("title");
  expect((await alive("sbx-2").exec("git rev-list --count HEAD")).stdout.trim()).toBe("3");
  expect((await createProjectStore(handle.db).sandboxState(projectId))?.sandboxId).toBe("sbx-2");
  expect(await snapshots.restorable(projectId)).toHaveLength(2);
});

test("a restore that fails ends the run and never replaces the project with a blank one", async () => {
  await run("a counter", write("src/App.tsx", "counter"));
  await alive("sbx-1").kill();
  objects.failWith = new Error("storage unavailable");
  const events = await run("add a title", write("src/Title.tsx", "title"), "followup");
  expect(events.at(-1)).toEqual({ type: "run_failed", error: "storage unavailable" });
  expect(boxes.get("sbx-2")!.killed).toBe(true);
  expect((await createProjectStore(handle.db).sandboxState(projectId))?.sandboxId).toBe("sbx-1");
});

test("rewinding restores an old version, even into a new sandbox, without calling a model", async () => {
  await run("a counter", write("src/App.tsx", "counter"));
  await run("a timer", write("src/App.tsx", "timer"), "followup");
  const [, first] = await snapshots.list(projectId);
  await alive("sbx-1").kill();
  const events = await run("Go back to version 1", new FakeProvider([]), "rewind", { rewindTo: { commitSha: first!.commitSha, version: 1 } });
  expect(events.map((event) => event.type)).toEqual(["run_started", "round_completed", "preview_ready", "assistant_text", "run_completed"]);
  expect(await alive("sbx-2").readFile("src/App.tsx")).toBe("counter");
  expect((await snapshots.restorable(projectId)).map((row) => row.summary)).toEqual(["Went back to version 1.", "Done.", "Done."]);
});

test("a retried job continues the saved conversation instead of starting over", async () => {
  const [row] = await handle.db.insert(runs).values({ projectId, prompt: "a counter", rounds: 1 }).returning();
  const store = createProjectStore(handle.db);
  await store.remember(row!.id, { role: "user", content: [{ type: "text", text: "a counter" }] });
  await store.remember(row!.id, { role: "assistant", content: [{ type: "tool_use", id: "t9", name: "write_file", input: {} }] });
  const provider = new FakeProvider([say("Finished the counter.")]);
  const events = await retry({ runId: row!.id, projectId, prompt: "a counter", kind: "start" }, provider);
  expect(provider.requests[0]!.messages).toEqual([
    { role: "user", content: [{ type: "text", text: "a counter" }] },
    { role: "assistant", content: [{ type: "tool_use", id: "t9", name: "write_file", input: {} }] },
    { role: "user", content: [{ type: "tool_result", toolUseId: "t9", content: INTERRUPTED_TOOL_CALL, isError: true }] },
  ]);
  expect(events).toContainEqual({ type: "round_completed", round: 1 });
  expect((await store.progress(row!.id)).messages).toHaveLength(4);
});
