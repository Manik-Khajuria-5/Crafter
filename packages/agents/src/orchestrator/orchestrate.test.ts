import { expect, test } from "bun:test";
import type { AgentEvent, PlannedTodo } from "@crafter/shared";
import { BLOCKED, HALTED, orchestrate, type OrchestrateOptions, type TaskState } from "./orchestrate";

const todo = (key: string, dependsOn: string[] = []): PlannedTodo => ({ key, title: key, detail: key, role: "coder", dependsOn, files: [] });
const plan = [todo("app", ["list", "chart"]), todo("list", ["store"]), todo("chart"), todo("store")];

async function play(options: Partial<OrchestrateOptions> = {}, todos = plan) {
  const log: string[] = [];
  const result = await orchestrate(todos, {
    onEvent: (event: AgentEvent) => void (event.type === "todo_updated" && log.push(`${event.key} ${event.status}`)),
    runTask: async ({ key }) => ({ ok: true, summary: `${key} summary` }),
    ...options,
  });
  return { log, ...result };
}

test("runs levels in order and hands results to dependents", async () => {
  const backgrounds: Record<string, string> = {};
  const { log, completed } = await play({
    runTask: async ({ key }, { background }) => {
      backgrounds[key] = background;
      return { ok: true, summary: `${key} summary` };
    },
  });
  expect(completed).toBe(true);
  expect(log).toEqual([
    "chart RUNNING", "store RUNNING", "chart DONE", "store DONE",
    "list RUNNING", "list DONE",
    "app RUNNING", "app DONE",
  ]);
  expect(backgrounds.store).toBe("");
  expect(backgrounds.app).toBe('Result of "list":\nlist summary\n\nResult of "chart":\nchart summary');
});

test("a failed todo blocks only what depends on it", async () => {
  const { states, completed } = await play({
    runTask: async ({ key }) => {
      if (key === "store") throw new Error("no space left");
      return { ok: true, summary: "fine" };
    },
  });
  expect(completed).toBe(true);
  expect(Object.fromEntries(states)).toEqual({
    chart: { status: "DONE", summary: "fine" },
    store: { status: "FAILED", summary: "no space left" },
    list: { status: "SKIPPED", summary: BLOCKED },
    app: { status: "SKIPPED", summary: BLOCKED },
  });
});

test("finished todos are not run again", async () => {
  const finished = new Map<string, TaskState>([["store", { status: "DONE", summary: "kept" }], ["chart", { status: "FAILED", summary: "old" }]]);
  const { log, states } = await play({ finished });
  expect(log).not.toContain("store RUNNING");
  expect(log).toContain("chart RUNNING");
  expect(states.get("store")!.summary).toBe("kept");
});

test("a closed gate or a stop ends the run and skips the rest", async () => {
  const gated = await play({ afterLevel: async ({ isLast }) => isLast });
  expect(gated.completed).toBe(false);
  expect(gated.states.get("app")).toEqual({ status: "SKIPPED", summary: HALTED });
  const controller = new AbortController();
  const stopped = await play({
    signal: controller.signal,
    runTask: async () => {
      controller.abort();
      return { ok: false, summary: "" };
    },
  });
  expect(stopped.completed).toBe(false);
  expect([...stopped.states.values()].map((state) => state.status)).toEqual(["SKIPPED", "SKIPPED", "SKIPPED", "SKIPPED"]);
});
