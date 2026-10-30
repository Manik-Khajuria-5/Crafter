import { afterEach, beforeEach, expect, test } from "bun:test";
import { FakeProvider, FakeSandbox, callTool, say, type LLMRequest, type ModelRole } from "@crafter/agents";
import { gateProvider } from "@crafter/agents/testing";
import { createHarness, readMessages, type Harness } from "@crafter/api/testing";
import { createLogger, parseLiveMessage, type RunJob } from "@crafter/shared";
import { createEventSink, type Publisher } from "./event-sink";
import { processRun, type SandboxProvider } from "./process-run";
import { createProjectStore } from "./stores";

const ok = (stdout = "") => ({ exitCode: 0, stdout, stderr: "" });
const logger = createLogger("e2e", { level: "silent" });

let harness: Harness;
let sandbox: FakeSandbox;

beforeEach(async () => {
  harness = await createHarness();
  sandbox = new FakeSandbox({ "package.json": "{}", "src/App.tsx": "export default 1;" }, "sbx-1")
    .onExec("test -f", ok())
    .onExec("curl", ok("200"))
    .onExec("tail -c", ok())
    .onExec("npx tsc", ok());
});

afterEach(() => harness.close());

const sandboxes: SandboxProvider = { create: async () => sandbox, connect: async () => sandbox };
const publisher: Publisher = { publish: async (_channel, raw) => harness.bus.publish(parseLiveMessage(raw)!) };

async function work(job: RunJob, provider: FakeProvider) {
  const onEvent = createEventSink({ db: harness.db, publisher, runId: job.runId });
  const gates = gateProvider();
  const registry = {
    forRole: (role: ModelRole) => ({ provider: "fake", model: "fake-model", maxTokens: 1000, llm: role === "triage" ? gates : provider }),
  };
  await processRun(job, { projects: createProjectStore(harness.db), sandboxes, registry, onEvent, logger });
  await harness.lock.release(job.projectId, job.runId);
}

const textsOf = (request: LLMRequest) =>
  request.messages.flatMap((message) => message.content.flatMap((block) => (block.type === "text" ? [`${message.role}: ${block.text}`] : [])));

test("a prompt flows from the api through the worker and back over sse", async () => {
  const project = (await harness.call("alice", "POST", "/projects", { name: "Counter" })).body.project;
  const run = (await harness.call("alice", "POST", `/projects/${project.id}/runs`, { prompt: "build a counter" })).body.run;
  const stream = await harness.app.handle(new Request(`http://api.test/runs/${run.id}/events`, { headers: { authorization: "Bearer alice" } }));
  const reading = readMessages(stream, 50);

  await work(harness.queue.jobs[0]!, new FakeProvider([
    callTool("t1", "write_file", { path: "src/App.tsx", content: "export default 2;" }, "Writing the counter."),
    say("Built a counter."),
  ]));

  const received = await reading;
  const persisted = received.filter((entry) => entry.id !== undefined);
  expect(persisted.map((entry) => entry.id)).toEqual(persisted.map((_, index) => index + 1));
  expect(persisted.map((entry) => entry.message.event.type)).toEqual([
    "run_queued",
    "run_started",
    "usage",
    "usage",
    "usage",
    "preview_ready",
    "usage",
    "assistant_text",
    "tool_call",
    "tool_result",
    "usage",
    "assistant_text",
    "round_completed",
    "run_completed",
  ]);
  expect(received.some((entry) => entry.message.event.type === "assistant_delta")).toBe(true);
  expect(sandbox.file("src/App.tsx")).toBe("export default 2;");

  const finished = (await harness.call("alice", "GET", `/runs/${run.id}`)).body.run;
  expect(finished).toMatchObject({ status: "COMPLETED", summary: "Built a counter.", finishedAt: expect.any(String) });
  const stored = (await harness.call("alice", "GET", `/projects/${project.id}`)).body.project;
  expect(stored).toMatchObject({ sandboxId: "sbx-1", previewUrl: "https://5173-sbx-1.sandbox.test" });

  await harness.call("alice", "POST", `/projects/${project.id}/runs`, { prompt: "make it blue" });
  const followup = new FakeProvider([say("It is blue now.")]);
  await work(harness.queue.jobs[1]!, followup);
  expect(harness.queue.jobs[1]!.kind).toBe("followup");
  expect(textsOf(followup.requests[0]!)).toEqual([
    "user: build a counter",
    "assistant: Writing the counter.",
    "assistant: Built a counter.",
    "user: make it blue",
  ]);
});
