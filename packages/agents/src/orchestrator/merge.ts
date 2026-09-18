import type { PlannedTodo } from "@crafter/shared";
import type { EventSink } from "../agent/loop";
import type { Sandbox } from "../sandbox/types";
import { GitError, IDENTITY, ProjectRepo, shellQuote } from "../snapshot/repo";
import { syncDependencies } from "../snapshot/restore";
import type { TaskOutcome } from "./orchestrate";
import type { Worktree } from "./worktrees";

export type Conflict = { todo: PlannedTodo; files: string[]; sandbox: Sandbox };

export type ConflictResolver = (conflict: Conflict) => Promise<boolean>;

export type LevelMergerOptions = { sandbox: Sandbox; onEvent: EventSink; resolve?: ConflictResolver };

type Manifest = Record<string, unknown> & { dependencies?: object; devDependencies?: object };

const LOCKFILE = "package-lock.json";
const MANIFEST = "package.json";
const CHANGED = "git -c core.quotePath=false diff --name-only";

const linesOf = (text: string) => text.split("\n").filter(Boolean);

async function git(sandbox: Sandbox, label: string, command: string): Promise<string> {
  const result = await sandbox.exec(command, { timeoutMs: 60_000 });
  if (result.exitCode !== 0) throw new GitError(label, result.stderr || result.stdout);
  return result.stdout.trim();
}

export function mergeManifests(mine: string, theirs: string): string {
  const [left, right] = [JSON.parse(mine) as Manifest, JSON.parse(theirs) as Manifest];
  const dependencies = { ...right.dependencies, ...left.dependencies };
  const devDependencies = { ...right.devDependencies, ...left.devDependencies };
  return `${JSON.stringify({ ...right, ...left, dependencies, devDependencies }, null, 2)}\n`;
}

async function settleManifests(sandbox: Sandbox, files: string[]): Promise<string[]> {
  const settled = new Set<string>();
  if (files.includes(LOCKFILE) && (await sandbox.exec(`git checkout -q --theirs -- ${LOCKFILE}`)).exitCode === 0) settled.add(LOCKFILE);
  if (files.includes(MANIFEST)) {
    const [mine, theirs] = [await sandbox.exec(`git show :2:${MANIFEST}`), await sandbox.exec(`git show :3:${MANIFEST}`)];
    try {
      await sandbox.writeFile(MANIFEST, mergeManifests(mine.stdout, theirs.stdout));
      settled.add(MANIFEST);
    } catch {
      return files.filter((file) => !settled.has(file));
    }
  }
  return files.filter((file) => !settled.has(file));
}

export class LevelMerger {
  readonly touched = new Map<string, string[]>();
  private from: string | undefined;

  constructor(private readonly options: LevelMergerOptions) {}

  readonly before = async (): Promise<void> => {
    const repo = new ProjectRepo(this.options.sandbox, await new ProjectRepo(this.options.sandbox).head());
    this.from = (await repo.commit("work before parallel todos")).sha;
  };

  readonly land = async (todo: PlannedTodo, tree: Worktree, outcome: TaskOutcome): Promise<TaskOutcome> => {
    const { sandbox } = this.options;
    const files = linesOf(await git(tree.sandbox, "diff", `${CHANGED} ${tree.base} HEAD`));
    const target = await git(sandbox, "rev-parse", "git rev-parse HEAD");
    const merged = await tree.sandbox.exec(`git ${IDENTITY} merge -q --no-verify --no-edit ${target}`, { timeoutMs: 60_000 });
    if (merged.exitCode !== 0) {
      const conflicts = linesOf(await git(tree.sandbox, "diff", `${CHANGED} --diff-filter=U`));
      if (conflicts.length === 0) throw new GitError("merge", merged.stderr || merged.stdout);
      const open = await settleManifests(tree.sandbox, conflicts);
      if (open.length > 0 && !(await this.resolved({ todo, files: open, sandbox: tree.sandbox }))) {
        return { ok: false, summary: `its changes clash with another todo in ${open.join(", ")}` };
      }
      await git(tree.sandbox, "commit", `git add -A && git ${IDENTITY} commit -q --no-verify --allow-empty --no-edit -m ${shellQuote(`merge into ${todo.key}`)}`);
    }
    await git(sandbox, "merge", `git ${IDENTITY} merge -q --no-ff --no-verify -m ${shellQuote(`${todo.key}: ${todo.title}`)} ${tree.branch}`);
    this.touched.set(todo.key, files);
    return outcome;
  };

  readonly after = async (): Promise<void> => {
    const { sandbox, onEvent } = this.options;
    const head = await git(sandbox, "rev-parse", "git rev-parse HEAD");
    if (!this.from || this.from === head) return;
    try {
      await syncDependencies(sandbox, this.from, head);
    } catch (error) {
      await onEvent({ type: "build_error", message: error instanceof Error ? error.message : String(error), file: MANIFEST });
    }
  };

  private async resolved(conflict: Conflict): Promise<boolean> {
    if (!(await this.options.resolve?.(conflict))) return false;
    const paths = conflict.files.map(shellQuote).join(" ");
    const markers = await conflict.sandbox.exec(`grep -lE '^(<<<<<<<|>>>>>>>)' -- ${paths} 2>/dev/null`);
    return markers.stdout.trim() === "";
  }
}
