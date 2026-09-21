import { describe, expect, test } from "bun:test";
import type { AgentEvent, PlannedTodo, TodoStatus } from "@crafter/shared";
import type { BuildError } from "../preview/build-errors";
import type { TestIssue } from "../subagents/tester";
import { checkLevel, type FixRequest, type MergeGateOptions } from "./merge-gate";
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

describe("the fix loop", () => {
  const issue = { message: "dead button" };

  async function loop(checks: BuildError[][], reviews: TestIssue[][], options: Partial<MergeGateOptions> = {}, isLast = true) {
    const fixes: FixRequest[] = [];
    let reviewed = 0;
    const verdict = await checkLevel(level({ app: "DONE" }, isLast), {
      ownership: { todos: [], touched: new Map() },
      onEvent: () => undefined,
      check: async () => checks.shift() ?? [],
      review: async () => {
        reviewed += 1;
        const issues = reviews.shift() ?? [];
        return { passed: issues.length === 0, issues, conclusive: true };
      },
      fix: async (request) => void fixes.push(request),
      ...options,
    });
    return { verdict, fixes, reviewed };
  }

  test("fixes build errors before asking for a review", async () => {
    const { verdict, fixes, reviewed } = await loop([[broken], []], [[]]);
    expect(verdict).toEqual({ passed: true, errors: [], issues: [], attempts: 1 });
    expect(fixes[0]).toMatchObject({ errors: [broken], issues: [], attempt: 1, maxAttempts: 3 });
    expect(reviewed).toBe(1);
  });

  test("sends review findings to the debugger and reviews again", async () => {
    const { verdict, fixes, reviewed } = await loop([], [[issue], []]);
    expect(verdict).toMatchObject({ passed: true, issues: [], attempts: 1 });
    expect(fixes[0]).toMatchObject({ errors: [], issues: [issue] });
    expect(reviewed).toBe(2);
  });

  test("gives up after three attempts, and only build errors close the gate", async () => {
    const stuck = await loop([[broken], [broken], [broken], [broken], [broken]], []);
    expect(stuck.verdict).toMatchObject({ passed: false, errors: [broken], attempts: 3 });
    expect(stuck.fixes.map((fix) => fix.attempt)).toEqual([1, 2, 3]);
    const picky = await loop([], [[issue], [issue], [issue], [issue], [issue]]);
    expect(picky.verdict).toMatchObject({ passed: true, issues: [issue], attempts: 3 });
  });

  test("reviews only the last level", async () => {
    expect((await loop([], [[issue]], {}, false)).reviewed).toBe(0);
  });

  test("does not start another fix after a stop", async () => {
    const controller = new AbortController();
    const { verdict, fixes } = await loop([[broken], [broken]], [], { signal: controller.signal, fix: async () => controller.abort() });
    expect(verdict).toMatchObject({ passed: false, attempts: 1 });
    expect(fixes).toHaveLength(0);
  });
});
