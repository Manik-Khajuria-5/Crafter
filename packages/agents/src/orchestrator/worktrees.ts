import { ScopedSandbox } from "../sandbox/scoped";
import type { Sandbox } from "../sandbox/types";
import { GitError, ProjectRepo, shellQuote, type RoundCommit } from "../snapshot/repo";

export const WORKTREE_DIRECTORY = ".git/crafter-trees";

const KEY = /^[a-z0-9][a-z0-9-]*$/;

export type Worktree = { key: string; branch: string; path: string; base: string; sandbox: Sandbox };

export class WorktreeManager {
  constructor(private readonly sandbox: Sandbox) {}

  private async run(label: string, command: string): Promise<string> {
    const result = await this.sandbox.exec(command, { timeoutMs: 60_000 });
    if (result.exitCode !== 0) throw new GitError(label, result.stderr || result.stdout);
    return result.stdout.trim();
  }

  async open(key: string): Promise<Worktree> {
    if (!KEY.test(key)) throw new GitError("worktree", `"${key}" is not a valid worktree name`);
    const path = `${WORKTREE_DIRECTORY}/${key}`;
    const branch = `crafter/${key}`;
    await this.discard(path);
    const base = await this.run("worktree", `git worktree add -q --force -B ${branch} ${path} HEAD && git rev-parse HEAD`);
    const modules = shellQuote(`${this.sandbox.root}/node_modules`);
    await this.run("worktree", `if [ -d node_modules ]; then ln -s ${modules} ${path}/node_modules; fi`);
    return { key, branch, path, base, sandbox: new ScopedSandbox(this.sandbox, path) };
  }

  commit(worktree: Worktree, message: string): Promise<RoundCommit> {
    return new ProjectRepo(worktree.sandbox, worktree.base).commit(message);
  }

  async close({ path, branch }: Pick<Worktree, "path" | "branch">): Promise<void> {
    await this.discard(path);
    await this.run("branch", `if git show-ref --verify --quiet refs/heads/${branch}; then git branch -q -D ${branch}; fi`);
  }

  async clear(): Promise<void> {
    await this.run("worktree", `rm -rf ${WORKTREE_DIRECTORY} && git worktree prune`);
    await this.run("branch", "git for-each-ref --format='delete %(refname)' refs/heads/crafter | git update-ref --stdin");
  }

  private async discard(path: string): Promise<void> {
    await this.run("worktree", `rm -rf ${path} && git worktree prune`);
  }
}
