import { expect, test } from "bun:test";
import type { AgentEvent, PlannedTodo, TodoStatus } from "@crafter/shared";
import type { BuildError } from "../preview/build-errors";
import { checkLevel } from "./merge-gate";
import type { FinishedLevel } from "./orchestrate";

const todo = (key: string): PlannedTodo => ({ key, title: key, detail: "", role: "coder", dependsOn: [], files: [] });
const broken: BuildError = { source: "typescript", file: "src/App.tsx", message: "TS1" };

function level(statuses: Record<string, TodoStatus>, isLast = false): FinishedLevel {
  const states = new Map(Object.entries(statuses).map(([key, status]) => [key, { status, summary: `${key} summary` }]));
  return { todos: Object.keys(statuses).map(todo), states, isLast };
}

test("reports every error of the merged app", async () => {
  const events: AgentEvent[] = [];
  const ownership = { todos: [todo("store")], touched: new Map([["store", ["src/App.tsx"]]]) };
  const verdict = await checkLevel(level({ store: "DONE" }), { ownership, check: async () => [broken], onEvent: (event) => void events.push(event) });
  expect(verdict).toEqual({ passed: false, errors: [{ ...broken, task: "store" }], issues: [], attempts: 0 });
  expect(events).toEqual([expect.objectContaining({ type: "build_error", file: "src/App.tsx", message: "TS1", task: "store" })]);
});

test("a level that changed nothing is not checked", async () => {
  const check = async () => Promise.reject(new Error("should not run"));
  expect((await checkLevel(level({ store: "FAILED" }), { check, ownership: { todos: [], touched: new Map() }, onEvent: () => undefined })).passed).toBe(true);
});
