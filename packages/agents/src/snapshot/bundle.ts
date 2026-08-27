import type { Sandbox } from "../sandbox/types";
import { GitError } from "./repo";

export type ProjectBundle = { head: string; bytes: Uint8Array };

export const MAX_BUNDLE_BYTES = 200 * 1024 * 1024;

export class BundleTooLargeError extends Error {
  constructor(readonly size: number) {
    super(`project bundle is ${size} bytes, over the ${MAX_BUNDLE_BYTES} byte limit`);
    this.name = "BundleTooLargeError";
  }
}

const SHA = /^[0-9a-f]{40}$/;

const bundlePath = () => `.git/crafter-${crypto.randomUUID()}.bundle`;

export async function createBundle(sandbox: Sandbox, commitSha: string, maxBytes = MAX_BUNDLE_BYTES): Promise<ProjectBundle> {
  if (!SHA.test(commitSha)) throw new GitError("bundle", `"${commitSha}" is not a commit sha`);
  const path = bundlePath();
  const command = `git merge-base --is-ancestor ${commitSha} HEAD && git bundle create -q ${path} HEAD && wc -c < ${path} && git rev-parse HEAD`;
  try {
    const result = await sandbox.exec(command, { timeoutMs: 120_000 });
    if (result.exitCode !== 0) throw new GitError("bundle", result.stderr || `commit ${commitSha} is not part of the current history`);
    const [size = "0", head = ""] = result.stdout.trim().split("\n").map((line) => line.trim());
    if (Number(size) > maxBytes) throw new BundleTooLargeError(Number(size));
    return { head, bytes: await sandbox.readBytes(path) };
  } finally {
    await sandbox.remove(path).catch(() => undefined);
  }
}
