import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { LocalSandbox } from "../sandbox/local";
import { PathEscapeError } from "../sandbox/paths";
import { ProjectRepo } from "../snapshot/repo";
import { WORKTREE_DIRECTORY, WorktreeManager } from "./worktrees";

let sandbox: LocalSandbox;
let repo: ProjectRepo;
let trees: WorktreeManager;

beforeEach(async () => {
  sandbox = await LocalSandbox.create({ "src/App.tsx": "app", "node_modules/react/index.js": "react" });
  repo = new ProjectRepo(sandbox);
  await repo.ensure();
  trees = new WorktreeManager(sandbox);
});

afterEach(() => sandbox.kill());

const output = async (command: string) => (await sandbox.exec(command)).stdout.trim();

describe("WorktreeManager", () => {
  test("keeps parallel edits apart and out of the project", async () => {
    const [left, right] = [await trees.open("left"), await trees.open("right")];
    await left.sandbox.writeFile("src/App.tsx", "left");
    await right.sandbox.writeFile("src/App.tsx", "right");
    expect(await sandbox.readFile("src/App.tsx")).toBe("app");
    expect(await left.sandbox.readFile("src/App.tsx")).toBe("left");
    expect((await right.sandbox.exec("cat src/App.tsx")).stdout).toBe("right");
    expect(await output("git status --porcelain")).toBe("");
  });

  test("commits only real work, on the worktree's own branch", async () => {
    const tree = await trees.open("store");
    expect(await trees.commit(tree, "nothing")).toEqual({ sha: tree.base, changed: false, filesChanged: 0 });
    await tree.sandbox.writeFile("src/store.ts", "store");
    const commit = await trees.commit(tree, "add store");
    expect(commit).toMatchObject({ changed: true, filesChanged: 1 });
    expect(await output("git rev-parse crafter/store")).toBe(commit.sha);
    expect(await repo.head()).toBe(tree.base);
  });

  test("shares installed packages without committing them", async () => {
    const tree = await trees.open("store");
    expect(await tree.sandbox.readFile("node_modules/react/index.js")).toBe("react");
    expect((await trees.commit(tree, "nothing")).changed).toBe(false);
    await trees.close(tree);
    expect(await sandbox.exists("node_modules/react/index.js")).toBe(true);
  });

  test("starts clean when a crashed run left a tree behind", async () => {
    const before = await trees.open("store");
    await before.sandbox.writeFile("src/half.ts", "half");
    await trees.commit(before, "half done");
    const again = await trees.open("store");
    expect(await again.sandbox.exists("src/half.ts")).toBe(false);
    expect(again.base).toBe(before.base);
  });

  test("removes trees and branches one by one or all at once", async () => {
    const tree = await trees.open("one");
    await trees.open("two");
    await trees.close(tree);
    await trees.close(tree);
    expect(await output("git branch --list 'crafter/*' --format='%(refname:short)'")).toBe("crafter/two");
    await trees.clear();
    expect(await output("git branch --list 'crafter/*'")).toBe("");
    expect(await sandbox.exists(WORKTREE_DIRECTORY)).toBe(false);
    expect(await output("git worktree list | wc -l")).toBe("1");
  });

  test("rejects names that could leave the directory", async () => {
    await expect(trees.open("../escape")).rejects.toThrow("not a valid worktree name");
  });
});

test("a scoped sandbox sees its own directory as the root", async () => {
  const tree = await trees.open("scope");
  const entries = await tree.sandbox.list(".", 2);
  expect(entries.map((entry) => entry.path)).toContain("src/App.tsx");
  expect(tree.sandbox.hostFor(5173)).toBe(sandbox.hostFor(5173));
  expect(() => tree.sandbox.exec("true", { cwd: "../.." })).toThrow(PathEscapeError);
  expect(() => tree.sandbox.readFile("../../config")).toThrow(PathEscapeError);
  await expect(tree.sandbox.kill()).rejects.toThrow("cannot be killed");
});
