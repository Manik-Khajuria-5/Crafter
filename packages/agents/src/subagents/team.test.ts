import { describe, expect, test } from "bun:test";
import { agentRoleSchema, type AgentEvent, type AgentRole } from "@crafter/shared";
import { forTask } from "../agent/task-events";
import { FakeProvider, callTool, say, type ScriptStep } from "../llm/providers/fake";
import { DEFAULT_MODELS, type ModelRole } from "../llm/registry";
import { FakeSandbox } from "../sandbox/fake";
import type { SubAgentDeps } from "./base";
import { runDebugger } from "./debugger";
import { TEAM } from "./team";

const ROLES = agentRoleSchema.options;
const WRITERS: AgentRole[] = ["coder", "uiExpert", "debugger"];

function setup(script: ScriptStep[], extra: Partial<SubAgentDeps> = {}) {
  const llm = new FakeProvider(script);
  const events: AgentEvent[] = [];
  const asked: ModelRole[] = [];
  const sandbox = new FakeSandbox({ "src/App.tsx": "broken" });
  const deps: SubAgentDeps = {
    sandbox,
    registry: { forRole: (role) => (asked.push(role), { provider: "fake", model: "fake", maxTokens: 100, llm }) },
    onEvent: (event) => void events.push(event),
    ...extra,
  };
  return { llm, events, asked, sandbox, deps };
}

describe("the team", () => {
  test.each(ROLES)("%s runs under its own role and model", async (role) => {
    expect(TEAM[role].spec.role).toBe(role);
    expect(DEFAULT_MODELS[role]).toBeDefined();
    const { deps, asked } = setup([say("ok")]);
    expect(await TEAM[role].run({ title: "T", detail: "D" }, deps)).toMatchObject({ ok: true });
    expect(asked).toEqual([role]);
  });

  test("only roles that write code can write files", () => {
    for (const role of ROLES) {
      const { tools, writesCode } = TEAM[role].spec;
      const canWrite = tools.some((tool) => ["write_file", "edit_file"].includes(tool.name));
      expect([role, canWrite, writesCode]).toEqual([role, WRITERS.includes(role), WRITERS.includes(role)]);
    }
  });

  test("a stop and an empty budget both end an agent early", async () => {
    const controller = new AbortController();
    controller.abort();
    const stopped = setup([say("never")], { signal: controller.signal });
    expect(await TEAM.coder.run({ title: "T", detail: "D" }, stopped.deps)).toMatchObject({ ok: false, status: "aborted" });
    const broke = setup([say("never")], { budget: () => false });
    expect(await TEAM.coder.run({ title: "T", detail: "D" }, broke.deps)).toMatchObject({ ok: false, status: "budget_exhausted" });
    expect(stopped.llm.requests.length + broke.llm.requests.length).toBe(0);
  });
});

test("the debugger edits the broken file and its work is visible as events", async () => {
  const { deps, events, sandbox } = setup([
    callTool("t1", "edit_file", { path: "src/App.tsx", edits: [{ oldText: "broken", newText: "fixed" }] }),
    say("App.tsx had a typo."),
  ]);
  const errors = [{ source: "vite" as const, file: "src/App.tsx", message: "Unexpected token" }];
  const report = await runDebugger({ goal: "a todo app", errors, issues: [], attempt: 1, maxAttempts: 3 }, deps);
  expect(report.summary).toBe("App.tsx had a typo.");
  expect(sandbox.file("src/App.tsx")).toBe("fixed");
  expect(events.filter((event) => event.type === "tool_result")).toEqual([expect.objectContaining({ name: "edit_file", ok: true })]);
});

test("every event of a todo carries its key, from start to finish", async () => {
  const events: AgentEvent[] = [];
  const { deps } = setup([callTool("t1", "read_file", { path: "src/App.tsx" }), say("Read it.")]);
  await TEAM.coder.run({ title: "Read", detail: "D" }, { ...deps, onEvent: forTask((event) => void events.push(event), "read-app") });
  expect(events[0]).toEqual({ type: "agent_started", role: "coder", title: "Read", task: "read-app" });
  expect(events.at(-1)).toEqual({ type: "agent_finished", role: "coder", title: "Read", ok: true, summary: "Read it.", task: "read-app" });
  expect(events.every((event) => event.task === "read-app")).toBe(true);
});
