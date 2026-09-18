import { afterEach, beforeEach, expect, test } from "bun:test";
import type { PlannedTodo } from "@crafter/shared";
import { LocalSandbox } from "../sandbox/local";
import type { Sandbox } from "../sandbox/types";
import { ProjectRepo } from "../snapshot/repo";
import { inParallel, inPool } from "./parallel";
import { WorktreeManager } from "./worktrees";

let sandbox: LocalSandbox;

beforeEach(async () => {
  sandbox = await LocalSandbox.create({ "src/App.tsx": "app" });
  await new ProjectRepo(sandbox).ensure();
});

afterEach(() => sandbox.kill());

const todo = (key: string): PlannedTodo => ({ key, title: key, detail: "", role: "coder", dependsOn: [], files: [] });

test("inPool never runs more than its size at once and finishes everything", async () => {
  let active = 0;
  let peak = 0;
  const done: number[] = [];
  await inPool([1, 2, 3, 4, 5], 2, async (item) => {
    active += 1;
    peak = Math.max(peak, active);
    await Bun.sleep(2);
    active -= 1;
    done.push(item);
  });
  expect(peak).toBe(2);
  expect(done.sort()).toEqual([1, 2, 3, 4, 5]);
});

test("todos overlap in time, land one at a time in plan order and clean up", async () => {
  const landed: string[] = [];
  const steps: string[] = [];
  const strategy = inParallel({
    worktrees: new WorktreeManager(sandbox),
    before: async () => void steps.push("before"),
    after: async () => void steps.push("after"),
    land: async ({ key }, tree, outcome) => {
      landed.push(`${key} from ${tree.branch}`);
      return key === "clash" ? { ok: false, summary: "conflict" } : outcome;
    },
  });
  let running = 0;
  let overlapped = false;
  const outcomes = await strategy([todo("slow"), todo("clash"), todo("idle"), todo("broken")], async ({ key }, box?: Sandbox) => {
    running += 1;
    overlapped ||= running > 1;
    if (key !== "idle") await box!.writeFile(`src/${key}.ts`, key);
    await Bun.sleep(key === "slow" ? 20 : 5);
    running -= 1;
    return { ok: key !== "broken", summary: key };
  });
  expect(overlapped).toBe(true);
  expect(landed).toEqual(["slow from crafter/slow", "clash from crafter/clash"]);
  expect(Object.fromEntries(outcomes)).toEqual({
    slow: { ok: true, summary: "slow" },
    clash: { ok: false, summary: "conflict" },
    idle: { ok: true, summary: "idle" },
    broken: { ok: false, summary: "broken" },
  });
  expect(steps).toEqual(["before", "after"]);
  expect((await sandbox.exec("git worktree list | wc -l")).stdout.trim()).toBe("1");
});
