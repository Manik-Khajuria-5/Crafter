import type { Sandbox } from "../sandbox/types";

export type RoundCommit = { sha: string; changed: boolean; filesChanged: number };

export class GitError extends Error {
  constructor(command: string, detail: string) {
    super(`git ${command.split(" ")[0]} failed: ${detail.trim().slice(0, 500) || "no output"}`);
    this.name = "GitError";
  }
}

export const IDENTITY = "-c user.name=crafter -c user.email=crafter@localhost";

const PREPARE = [
  "if [ ! -e .git ]; then git init -q -b main; fi",
  "mkdir -p .git/info",
  "{ grep -qxF node_modules .git/info/exclude 2>/dev/null || printf 'node_modules\\ndist\\n' >> .git/info/exclude; }",
  "git rm -r -q --cached --ignore-unmatch node_modules",
].join(" && ");

export const shellQuote = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`;

export class ProjectRepo {
  constructor(
    private readonly sandbox: Sandbox,
    private last?: string,
  ) {}

  protected async git(args: string): Promise<string> {
    const result = await this.sandbox.exec(`git ${args}`, { timeoutMs: 60_000 });
    if (result.exitCode !== 0) throw new GitError(args, result.stderr || result.stdout);
    return result.stdout.trim();
  }

  async head(): Promise<string | undefined> {
    const result = await this.sandbox.exec("git rev-parse --verify -q HEAD");
    return result.exitCode === 0 ? result.stdout.trim() : undefined;
  }

  async ensure(): Promise<void> {
    const prepared = await this.sandbox.exec(PREPARE, { timeoutMs: 60_000 });
    if (prepared.exitCode !== 0) throw new GitError("init", prepared.stderr || prepared.stdout);
    this.last = (await this.head()) ?? (await this.commit("initial project")).sha;
  }

  async commit(message: string): Promise<RoundCommit> {
    const before = this.last;
    await this.git("add -A");
    const staged = await this.git("diff --cached --name-only");
    if (staged || !before) await this.git(`${IDENTITY} commit -q --no-verify --allow-empty -m ${shellQuote(message)}`);
    const sha = await this.git("rev-parse HEAD");
    this.last = sha;
    const files = before && before !== sha ? await this.git(`diff --name-only ${before} ${sha}`) : "";
    return { sha, changed: sha !== before, filesChanged: files.split("\n").filter(Boolean).length };
  }

  async rewind(commitSha: string, message: string): Promise<RoundCommit> {
    if (!/^[0-9a-f]{40}$/.test(commitSha)) throw new GitError("rewind", `"${commitSha}" is not a commit sha`);
    await this.git(`cat-file -e ${commitSha}^{commit}`);
    await this.commit("unsaved work before rewind");
    await this.git(`read-tree --reset -u ${commitSha}`);
    return this.commit(message);
  }
}
