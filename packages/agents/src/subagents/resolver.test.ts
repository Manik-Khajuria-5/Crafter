import { afterEach, beforeEach, expect, test } from "bun:test";
import type { AgentEvent, PlannedTodo } from "@crafter/shared";
import { FakeProvider, callTool, say, type ScriptStep } from "../llm/providers/fake";
import { LevelMerger } from "../orchestrator/merge";
import { inParallel } from "../orchestrator/parallel";
import { WorktreeManager } from "../orchestrator/worktrees";
import { LocalSandbox } from "../sandbox/local";
import { ProjectRepo } from "../snapshot/repo";
import { conflictResolver } from "./resolver";

let sandbox: LocalSandbox;

beforeEach(async () => {
  sandbox = await LocalSandbox.create({ "src/App.tsx": "base\n" });
  await new ProjectRepo(sandbox).ensure();
});

afterEach(() => sandbox.kill());

const todo = (key: string): PlannedTodo => ({ key, title: `Add ${key}`, detail: `Show ${key}.`, role: "coder", dependsOn: [], files: [] });

async function clash(script: ScriptStep[], keys = ["list", "chart"]) {
  const llm = new FakeProvider(script);
  const events: AgentEvent[] = [];
  const onEvent = (event: AgentEvent) => void events.push(event);
  const registry = { forRole: () => ({ provider: "fake", model: "fake", maxTokens: 100, llm }) };
  const { before, land, after } = new LevelMerger({ sandbox, onEvent, resolve: conflictResolver({ sandbox, registry, onEvent }) });
  const strategy = inParallel({ worktrees: new WorktreeManager(sandbox), before, land, after });
  const outcomes = await strategy(keys.map(todo), async ({ key }, box) => {
    await box!.writeFile("src/App.tsx", `${key}\n`);
    return { ok: true, summary: key };
  });
  return { llm, events, outcomes, app: await sandbox.readFile("src/App.tsx") };
}

const write = (id: string, content: string) => callTool(id, "write_file", { path: "src/App.tsx", content });

test("a resolved conflict lands with both features", async () => {
  const { llm, events, outcomes, app } = await clash([callTool("t1", "read_file", { path: "src/App.tsx" }), write("t2", "list\nchart\n"), say("Kept both.")]);
  expect(app).toBe("list\nchart\n");
  expect(outcomes.get("chart")).toEqual({ ok: true, summary: "chart" });
  expect(llm.requests[1]!.messages.at(-1)!.content[0]).toMatchObject({ content: expect.stringMatching(/<<<<<<< HEAD\nchart\n=======\nlist\n>>>>>>>/) });
  expect(events.every((event) => event.task === "chart")).toBe(true);
  expect((await sandbox.exec("git status --porcelain && git branch --list 'crafter/*'")).stdout).toBe("");
});

test("markers left behind mean the todo fails and the app stays as it was", async () => {
  const { outcomes, app } = await clash([say("Looks fine.")]);
  expect(outcomes.get("chart")).toMatchObject({ ok: false, summary: expect.stringContaining("src/App.tsx") });
  expect(app).toBe("list\n");
});

test("a resolver that commits by itself still lands", async () => {
  const command = "printf 'both\\n' > src/App.tsx && git add -A && git -c user.name=a -c user.email=a@b commit -qm mine";
  const { outcomes, app } = await clash([callTool("t1", "run_command", { command }), say("Committed.")]);
  expect(outcomes.get("chart")!.ok).toBe(true);
  expect(app).toBe("both\n");
});

test("each later todo is merged with everything already landed", async () => {
  const { app, outcomes } = await clash(
    [write("t1", "list\nchart\n"), say("ok"), write("t2", "list\nchart\nform\n"), say("ok")],
    ["list", "chart", "form"],
  );
  expect(app).toBe("list\nchart\nform\n");
  expect([...outcomes.values()].every((outcome) => outcome.ok)).toBe(true);
});
