import { afterEach, beforeEach, expect, test } from "bun:test";
import type { AgentEvent } from "@crafter/shared";
import { FakeProvider, callTool, say, type ScriptStep } from "../llm/providers/fake";
import type { ModelRole } from "../llm/registry";
import { LocalSandbox } from "../sandbox/local";
import { runComplexBuild, type ComplexBuildDeps } from "./complex-build";

const ok = (stdout = "") => ({ exitCode: 0, stdout, stderr: "" });
const stubs = [/^test -f/, /^curl/, /^tail/, /^npx tsc/].map((match) => ({ match, result: ok(match.source === "^curl" ? "200" : "") }));

let sandbox: LocalSandbox;

beforeEach(async () => {
  sandbox = await LocalSandbox.create({ "package.json": "{}", "src/App.tsx": "template" }, { stubs });
});

afterEach(() => sandbox.kill());

const todo = (key: string, dependsOn: string[] = []) => ({ key, title: key, detail: key, role: "coder", dependsOn, files: [`src/${key}.ts`] });
const write = (key: string) => callTool(`w-${key}`, "write_file", { path: `src/${key}.ts`, content: key });
const passed = [callTool("v1", "report_verdict", { passed: true }), say("ok")];
const summary = [callTool("s1", "run_summary", { summary: "All built." })];

async function build(scripts: Partial<Record<ModelRole, ScriptStep[]>>, extra: Partial<ComplexBuildDeps> = {}) {
  const events: AgentEvent[] = [];
  const llms = new Map<ModelRole, FakeProvider>();
  const forRole = (role: ModelRole) => {
    const llm = llms.get(role) ?? new FakeProvider(scripts[role] ?? []);
    llms.set(role, llm);
    return { provider: "fake", model: "fake", maxTokens: 1_000, llm };
  };
  const outcome = await runComplexBuild("a crm", { sandbox, registry: { forRole }, onEvent: (event) => void events.push(event), ...extra });
  return { events, outcome, types: events.map((event) => event.type) };
}

test("plans, builds level by level, reviews and summarizes", async () => {
  const { events, outcome, types } = await build({
    planner: [callTool("p1", "plan", { todos: [todo("store"), todo("list", ["store"])] })],
    coder: [write("store"), say("Exports store."), write("list"), say("Lists.")],
    tester: passed,
    summarizer: summary,
  });
  expect(outcome.status).toBe("completed");
  expect(types.filter((type) => type === "round_completed")).toHaveLength(2);
  expect(events.at(-1)).toEqual({ type: "run_completed", summary: "All built.", previewUrl: outcome.previewUrl });
  expect(await sandbox.readFile("src/list.ts")).toBe("list");
  expect(new Set(events.flatMap((event) => event.task ?? []))).toEqual(new Set(["store", "list", "@review"]));
});

test("a retry keeps finished todos and the plan", async () => {
  const saved = [
    { ...todo("store"), role: "coder" as const, status: "DONE" as const, summary: "Exports store." },
    { ...todo("list", ["store"]), role: "coder" as const, status: "RUNNING" as const, summary: "" },
  ];
  const { outcome, types } = await build({ coder: [write("list"), say("Lists.")], tester: passed, summarizer: summary }, { saved });
  expect(outcome.status).toBe("completed");
  expect(types[0]).toBe("run_resumed");
  expect(types).not.toContain("todo_planned");
});

test("fails when nothing could be built", async () => {
  const { events, outcome } = await build({ planner: [callTool("p1", "plan", { todos: [todo("store")] })], coder: [] });
  expect(outcome.status).toBe("failed");
  expect(events.at(-1)).toMatchObject({ type: "run_failed", error: expect.stringContaining("nothing could be built: fake provider script exhausted") });
});

test("a tester that crashes does not sink a working build", async () => {
  const { outcome } = await build({ planner: [callTool("p1", "plan", { todos: [todo("store")] })], coder: [write("store"), say("Done.")], summarizer: summary });
  expect(outcome.status).toBe("completed");
});
