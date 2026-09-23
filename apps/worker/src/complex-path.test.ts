import { afterEach, beforeEach, expect, test } from "bun:test";
import { FakeProvider, callTool, say, textOf, type LLMRequest, type LLMResponse, type ModelRole } from "@crafter/agents";
import { LocalSandbox, gateProvider } from "@crafter/agents/testing";
import { createHarness, type Harness } from "@crafter/api/testing";
import { listTodos } from "@crafter/db";
import { createLogger, parseLiveMessage, type AgentEvent } from "@crafter/shared";
import { createEventSink, type Publisher } from "./event-sink";
import { processRun, type SandboxProvider } from "./process-run";
import { createProjectStore } from "./stores";

const ok = (stdout = "") => ({ exitCode: 0, stdout, stderr: "" });
const stubs = [
  { match: /^test -f/, result: ok() },
  { match: /^curl/, result: ok("200") },
  { match: /^tail/, result: ok() },
];
const logger = createLogger("complex-path", { level: "silent" });

let harness: Harness;
let sandbox: LocalSandbox;
let projectId: string;

beforeEach(async () => {
  harness = await createHarness();
  const typecheck = { match: /^npx tsc/, get result() { return typeErrors.shift() ?? ok(); } };
  sandbox = await LocalSandbox.create({ "package.json": "{}", "src/App.tsx": "template\n" }, { id: "sbx-1", stubs: [...stubs, typecheck] });
  projectId = (await harness.call("alice", "POST", "/projects", { name: "CRM" })).body.project.id;
});

afterEach(async () => {
  typeErrors = [];
  await sandbox.kill();
  await harness.close();
});

let typeErrors: { exitCode: number; stdout: string; stderr: string }[] = [];

type Responder = (request: LLMRequest, turn: number) => LLMResponse;

const respondTo = (responder: Responder) => new FakeProvider(Array.from({ length: 40 }, () => (request) => responder(request, request.messages.length)));
const opening = (request: LLMRequest) => textOf(request.messages[0]!.content);
const write = (path: string, content: string) => callTool(`w-${path}`, "write_file", { path, content });

const PLAN = {
  todos: [
    { key: "store", title: "Contact store", detail: "Export contacts.", role: "coder", files: ["src/store.ts"] },
    { key: "theme", title: "Theme", detail: "Paper look.", role: "uiExpert", files: ["src/theme.ts"] },
    { key: "list", title: "Contact list", detail: "Show contacts.", role: "coder", dependsOn: ["store", "theme"], files: ["src/App.tsx"] },
    { key: "chart", title: "Deal chart", detail: "Show deals.", role: "coder", dependsOn: ["store"], files: ["src/App.tsx"] },
  ],
};

const team: Partial<Record<ModelRole, Responder>> = {
  planner: () => callTool("p1", "plan", PLAN),
  coder: (request, turn) => {
    const name = ["Contact store", "Contact list", "Deal chart"].find((title) => opening(request).startsWith(`# Task: ${title}`))!;
    if (turn > 1) return say(`${name} is ready.`);
    return name === "Contact store" ? write("src/store.ts", "store\n") : write("src/App.tsx", `${name}\n`);
  },
  uiExpert: (_request, turn) => (turn > 1 ? say("Paper theme.") : write("src/theme.ts", "theme\n")),
  debugger: (request, turn) => {
    if (turn > 1) return say("Sorted.");
    return opening(request).includes("merge conflicts") ? write("src/App.tsx", "Contact list\nDeal chart\n") : write("src/store.ts", "fixed\n");
  },
  tester: (_request, turn) => (turn > 1 ? say("Checked.") : callTool("v1", "report_verdict", { passed: true })),
  summarizer: () => callTool("s1", "run_summary", { summary: "Your CRM is ready." }),
};

async function work(overrides: Partial<Record<ModelRole, Responder>> = {}) {
  const job = harness.queue.jobs.at(-1)!;
  const events: AgentEvent[] = [];
  const requests: [ModelRole, LLMRequest][] = [];
  const gates = gateProvider({ complexity: { reason: "many screens", isComplex: true } });
  const publisher: Publisher = {
    publish: async (_channel, raw) => {
      const message = parseLiveMessage(raw)!;
      events.push(message.event);
      harness.bus.publish(message);
    },
  };
  const sandboxes: SandboxProvider = { create: async () => sandbox, connect: async () => sandbox };
  await processRun(job, {
    projects: createProjectStore(harness.db),
    sandboxes,
    registry: {
      forRole: (role) => {
        const responder = overrides[role] ?? team[role]!;
        const record: Responder = (request, turn) => (requests.push([role, request]), responder(request, turn));
        return { provider: "fake", model: "fake", maxTokens: 1_000, llm: role === "triage" ? gates : respondTo(record) };
      },
    },
    onEvent: createEventSink({ db: harness.db, publisher, runId: job.runId }),
    logger,
  });
  await harness.lock.release(job.projectId, job.runId);
  return { events, requests, todos: await listTodos(harness.db, job.runId), run: (await harness.call("alice", "GET", `/runs/${job.runId}`)).body.run };
}

const prompt = (text: string) => harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: text });

test("a complex prompt is planned, built in parallel, merged, repaired and reviewed", async () => {
  typeErrors = [{ ...ok("src/store.ts(1,1): error TS1005: ';' expected."), exitCode: 2 }];
  await prompt("a crm");
  const { events, requests, todos, run } = await work();
  expect(run).toMatchObject({ status: "COMPLETED", summary: "Your CRM is ready.", rounds: 2 });
  expect(todos.map(({ key, status }) => `${key} ${status}`)).toEqual(["store DONE", "theme DONE", "list DONE", "chart DONE"]);
  expect(await sandbox.readFile("src/App.tsx")).toBe("Contact list\nDeal chart\n");
  expect(await sandbox.readFile("src/store.ts")).toBe("fixed\n");
  expect((await sandbox.exec("git status --porcelain; git branch --list 'crafter/*'")).stdout).toBe("");
  expect(events).toContainEqual(expect.objectContaining({ type: "build_error", file: "src/store.ts", task: "store" }));
  const list = requests.find(([role, request]) => role === "coder" && opening(request).startsWith("# Task: Contact list"))!;
  expect(opening(list[1])).toContain('Result of "store":\nContact store is ready.');
});

test("a failed todo leaves the rest usable and the run says what is missing", async () => {
  await prompt("a crm");
  const uiExpert = () => {
    throw new Error("model unavailable");
  };
  const { todos, run } = await work({ uiExpert, summarizer: () => say("no summary") });
  expect(todos.map(({ status }) => status)).toEqual(["DONE", "FAILED", "SKIPPED", "DONE"]);
  expect(run).toMatchObject({ status: "COMPLETED", summary: "Built: Contact store, Deal chart. Not finished: Theme, Contact list." });
});

test("the follow-up to a complex build is made by one agent that knows the result", async () => {
  await prompt("a crm");
  await work();
  await prompt("make it blue");
  const { requests, run } = await work({ coder: () => say("It is blue now.") });
  expect(requests.map(([role]) => role)).toEqual(["coder"]);
  expect(requests[0]![1].messages.slice(0, 3).map((message) => textOf(message.content))).toEqual(["a crm", "Your CRM is ready.", "make it blue"]);
  expect(run.status).toBe("COMPLETED");
});
