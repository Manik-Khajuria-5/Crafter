import { afterEach, beforeEach, expect, test } from "bun:test";
import { FakeProvider, FakeSandbox, callTool, say, textOf, type ModelRole } from "@crafter/agents";
import { gateProvider, type GateAnswers } from "@crafter/agents/testing";
import { createHarness, type Harness } from "@crafter/api/testing";
import { designVariants, projects } from "@crafter/db";
import { createLogger, parseLiveMessage } from "@crafter/shared";
import { eq } from "drizzle-orm";
import { createEventSink, type Publisher } from "./event-sink";
import { processRun, type SandboxProvider } from "./process-run";
import { createProjectStore } from "./stores";

const ok = (stdout = "") => ({ exitCode: 0, stdout, stderr: "" });
const logger = createLogger("gate-chain", { level: "silent" });

let harness: Harness;
let projectId: string;
let booted: number;

beforeEach(async () => {
  harness = await createHarness();
  booted = 0;
  projectId = (await harness.call("alice", "POST", "/projects", { name: "Shop" })).body.project.id;
});

afterEach(() => harness.close());

const boot = async () => {
  booted += 1;
  return new FakeSandbox({ "package.json": "{}" }, `sbx-${booted}`).onExec("test -f", ok()).onExec("curl", ok("200")).onExec("tail -c", ok()).onExec("npx tsc", ok()).onExec(/worktree|for-each-ref/, ok());
};
const sandboxes: SandboxProvider = { create: boot, connect: boot };
const publisher: Publisher = { publish: async (_channel, raw) => harness.bus.publish(parseLiveMessage(raw)!) };

async function work(answers: GateAnswers, coder = new FakeProvider([])) {
  const job = harness.queue.jobs.at(-1)!;
  const gates = gateProvider(answers);
  await processRun(job, {
    projects: createProjectStore(harness.db),
    sandboxes,
    registry: { forRole: (role: ModelRole) => ({ provider: "fake", model: "fake", maxTokens: 1_000, llm: role === "triage" ? gates : coder }) },
    onEvent: createEventSink({ db: harness.db, publisher, runId: job.runId }),
    logger,
  });
  await harness.lock.release(job.projectId, job.runId);
  return gates.requests.map((request) => request.tools![0]!.name).sort();
}

const prompt = async (text: string) => (await harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: text })).body.run.id as string;
const runRow = async (id: string) => (await harness.call("alice", "GET", `/runs/${id}`)).body.run;
const unclear: GateAnswers = {
  complexity: { reason: "one screen", isComplex: false },
  clarify: { questions: [{ question: "What do you sell?", options: ["Books", "Shoes"] }] },
};

test("an unclear prompt pauses without a sandbox, then builds with the answers on the same run", async () => {
  const runId = await prompt("a shop");
  expect(await work(unclear)).toEqual(["clarify", "complexity", "triage"]);
  expect(await runRow(runId)).toMatchObject({ status: "CLARIFICATION_NEEDED", finishedAt: null });
  expect(booted).toBe(0);
  const [project] = await harness.db.select().from(projects).where(eq(projects.id, projectId));
  expect(project!.isComplex).toBe(false);

  const answers = [{ questionId: "q1", answer: "Books" }];
  expect((await harness.call("alice", "POST", `/runs/${runId}/continue`, { answers })).status).toBe(202);
  const coder = new FakeProvider([callTool("t1", "write_file", { path: "src/App.tsx", content: "books" }), say("Built a bookshop.")]);
  expect(await work({}, coder)).toEqual([]);
  expect(textOf(coder.requests[0]!.messages[0]!.content)).toContain("- What do you sell?\n  Books");
  expect(await runRow(runId)).toMatchObject({ status: "COMPLETED", summary: "Built a bookshop." });
  expect(booted).toBe(1);
});

test("a retried job does not reopen a paused run", async () => {
  const runId = await prompt("a shop");
  await work(unclear);
  expect(await work(unclear)).toEqual([]);
  expect((await runRow(runId)).status).toBe("CLARIFICATION_NEEDED");
});

test("chat first, then a build, still asks the first-build questions", async () => {
  const greeting = await prompt("hello");
  expect(await work({ triage: { kind: "chat", reply: "Hi! What should we build?" } })).toEqual(["triage"]);
  expect(await runRow(greeting)).toMatchObject({ status: "COMPLETED", summary: "Hi! What should we build?" });

  const build = await prompt("a shop");
  expect(harness.queue.jobs.at(-1)!.kind).toBe("followup");
  await work(unclear);
  expect((await runRow(build)).status).toBe("CLARIFICATION_NEEDED");
});

test("follow-ups on a built project only go through triage", async () => {
  await prompt("a shop");
  await work({}, new FakeProvider([say("Built.")]));
  await prompt("make it blue");
  expect(await work(unclear, new FakeProvider([say("Blue now.")]))).toEqual(["triage"]);
});

test("a complex prompt asks, styles and shows designs before the team starts", async () => {
  const gates: GateAnswers = {
    complexity: { reason: "several screens", isComplex: true },
    clarify: { questions: [{ question: "What do you sell?" }] },
    preferences: { questions: [{ question: "Light or dark?" }] },
    design: { title: "Calm", html: "<html><body>calm shop</body></html>" },
  };
  const runId = await prompt("a shop");
  const reply = (body: unknown) => harness.call("alice", "POST", `/runs/${runId}/continue`, body);
  const steps: unknown[] = [];
  const step = async () => {
    steps.push(await work(gates, gateProvider(gates)), (await runRow(runId)).status);
  };
  await step();
  await reply({ answers: [{ questionId: "q1", answer: "Books" }] });
  await step();
  await reply({ answers: [{ questionId: "p1", answer: "Dark" }] });
  await step();
  expect(steps).toEqual([
    ["clarify", "complexity", "triage"], "CLARIFICATION_NEEDED",
    ["preferences"], "AWAITING_UI_PREFERENCE",
    [], "AWAITING_DESIGN_SELECTION",
  ]);
  expect(booted).toBe(0);

  const decisions = createProjectStore(harness.db);
  const [variant] = await harness.db.select().from(designVariants).where(eq(designVariants.runId, runId));
  expect((await reply({ designId: variant!.id })).status).toBe(202);
  expect(await decisions.decisions(runId)).toMatchObject({ answers: [{ answer: "Books" }], preferences: [{ answer: "Dark" }], designId: variant!.id });

  const planner = new FakeProvider(Array.from({ length: 9 }, () => say("no plan")));
  await work(gates, planner);
  const brief = textOf(planner.requests[0]!.messages[0]!.content);
  for (const part of ["a shop", "Books", "Light or dark? Dark", "calm shop"]) expect(brief).toContain(part);
});
