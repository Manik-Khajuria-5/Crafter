import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { AgentEvent, PlannedTodo } from "@crafter/shared";
import { LocalSandbox } from "../sandbox/local";
import type { Sandbox } from "../sandbox/types";
import { ProjectRepo } from "../snapshot/repo";
import { LevelMerger, mergeManifests, type ConflictResolver } from "./merge";
import { inParallel } from "./parallel";
import { WorktreeManager } from "./worktrees";

let sandbox: LocalSandbox;
let events: AgentEvent[];

beforeEach(async () => {
  events = [];
  const stubs = [{ match: /npm install/, result: { exitCode: 0, stdout: "", stderr: "" } }];
  sandbox = await LocalSandbox.create({ "src/App.tsx": "one\ntwo\nthree\n", "package.json": '{"dependencies":{"react":"19"}}\n' }, { stubs });
  await new ProjectRepo(sandbox).ensure();
});

afterEach(() => sandbox.kill());

const todo = (key: string): PlannedTodo => ({ key, title: key, detail: "", role: "coder", dependsOn: [], files: [] });

async function level(work: Record<string, (box: Sandbox) => Promise<void>>, resolve?: ConflictResolver) {
  const merger = new LevelMerger({ sandbox, onEvent: (event) => void events.push(event), ...(resolve ? { resolve } : {}) });
  const { before, land, after } = merger;
  const strategy = inParallel({ worktrees: new WorktreeManager(sandbox), before, land, after });
  const outcomes = await strategy(Object.keys(work).map(todo), async ({ key }, box) => {
    await work[key]!(box!);
    return { ok: true, summary: `${key} done` };
  });
  return { outcomes: Object.fromEntries(outcomes), touched: Object.fromEntries(merger.touched) };
}

const installs = () => sandbox.commands.filter((command) => command.startsWith("npm install")).length;

describe("LevelMerger", () => {
  test("brings separate work together and records who touched what", async () => {
    await sandbox.writeFile("src/unsaved.ts", "kept");
    const { outcomes, touched } = await level({
      top: (box) => box.writeFile("src/App.tsx", "ONE\ntwo\nthree\n"),
      store: (box) => box.writeFile("src/store.ts", "store"),
    });
    expect(outcomes).toEqual({ top: { ok: true, summary: "top done" }, store: { ok: true, summary: "store done" } });
    expect(touched).toEqual({ top: ["src/App.tsx"], store: ["src/store.ts"] });
    expect(await sandbox.readFile("src/App.tsx")).toBe("ONE\ntwo\nthree\n");
    expect(await sandbox.readFile("src/store.ts")).toBe("store");
    expect((await sandbox.exec("git status --porcelain")).stdout).toBe("");
    expect(installs()).toBe(0);
  });

  test("fails only the later todo of a clash and never shows conflict markers", async () => {
    const { outcomes, touched } = await level({
      first: (box) => box.writeFile("src/App.tsx", "first\n"),
      second: (box) => box.writeFile("src/App.tsx", "second\n"),
    });
    expect(outcomes.first!.ok).toBe(true);
    expect(outcomes.second).toEqual({ ok: false, summary: "its changes clash with another todo in src/App.tsx" });
    expect(Object.keys(touched)).toEqual(["first"]);
    expect(await sandbox.readFile("src/App.tsx")).toBe("first\n");
  });

  test("packages added by two todos are combined and installed once", async () => {
    const add = (name: string) => (box: Sandbox) => box.writeFile("package.json", `{"dependencies":{"react":"19","${name}":"1"}}\n`);
    const { outcomes } = await level({ dates: add("dates"), charts: add("charts") });
    expect(outcomes.charts!.ok).toBe(true);
    expect(JSON.parse(await sandbox.readFile("package.json")).dependencies).toEqual({ react: "19", dates: "1", charts: "1" });
    expect(installs()).toBe(1);
  });
});

test("mergeManifests keeps the fields of both sides", () => {
  const merged = JSON.parse(mergeManifests('{"name":"mine","dependencies":{"a":"2"}}', '{"name":"theirs","type":"module","dependencies":{"a":"1","b":"1"}}'));
  expect(merged).toEqual({ name: "mine", type: "module", dependencies: { a: "2", b: "1" }, devDependencies: {} });
});
