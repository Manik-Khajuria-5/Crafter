import type { Sandbox } from "../sandbox/types";
import { GitError, ProjectRepo } from "./repo";

const MANIFESTS = "package.json package-lock.json";

export const INSTALL_COMMAND = "npm install --no-audit --no-fund";

export class RestoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RestoreError";
  }
}

export async function restoreBundle(sandbox: Sandbox, bytes: Uint8Array, commitSha: string): Promise<{ installed: boolean }> {
  if (!/^[0-9a-f]{40}$/.test(commitSha)) throw new RestoreError(`"${commitSha}" is not a commit sha`);
  const repo = new ProjectRepo(sandbox);
  await repo.ensure();
  const blank = await repo.head();
  const path = `.git/restore-${crypto.randomUUID()}.bundle`;
  try {
    await sandbox.writeBytes(path, bytes);
    const result = await sandbox.exec(`git fetch -q ${path} HEAD && git reset -q --hard ${commitSha} && git clean -fdq`, { timeoutMs: 120_000 });
    if (result.exitCode !== 0) throw new GitError("restore", result.stderr || result.stdout);
  } finally {
    await sandbox.remove(path).catch(() => undefined);
  }
  return { installed: await syncDependencies(sandbox, blank, commitSha) };
}

export async function syncDependencies(sandbox: Sandbox, from: string | undefined, to: string): Promise<boolean> {
  const unchanged = await sandbox.exec(`git diff --quiet ${from} ${to} -- ${MANIFESTS}`);
  if (unchanged.exitCode === 0) return false;
  const install = await sandbox.exec(INSTALL_COMMAND, { timeoutMs: 300_000 });
  if (install.exitCode !== 0) throw new RestoreError(`could not reinstall dependencies: ${(install.stderr || install.stdout).trim().slice(-500)}`);
  return true;
}
