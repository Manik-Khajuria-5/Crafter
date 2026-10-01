export type SiteFile = { path: string; bytes: Uint8Array; sha1: string };

export interface BuildSandbox {
  exec(command: string, options?: { cwd?: string; timeoutMs?: number; env?: Record<string, string> }): Promise<{ exitCode: number; stdout: string; stderr: string }>;
  readBytes(path: string): Promise<Uint8Array>;
}

export type SiteLimits = { maxFiles: number; maxBytes: number };

export const SITE_LIMITS: SiteLimits = { maxFiles: 1_000, maxBytes: 50 * 1024 * 1024 };

export const DIST = "dist";
export const BUILD_COMMAND = `npx vite build --outDir ${DIST} --emptyOutDir`;
export const LIST_COMMAND = `find ${DIST} -type f -printf '%s %P\\n'`;
export const BUILD_TIMEOUT_MS = 5 * 60_000;

const READ_AT_ONCE = 8;
const LOG_CHARS = 2_000;

export class SiteBuildError extends Error {
  constructor(
    message: string,
    readonly log = "",
  ) {
    super(message);
    this.name = "SiteBuildError";
  }
}

export type ListedFile = { path: string; size: number };

export function parseDistListing(stdout: string): ListedFile[] {
  return stdout
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const space = line.indexOf(" ");
      return { size: Number(line.slice(0, space)), path: line.slice(space + 1) };
    })
    .sort((a, b) => a.path.localeCompare(b.path));
}

export const sha1Of = (bytes: Uint8Array): string => new Bun.CryptoHasher("sha1").update(bytes).digest("hex");

function checkListing(files: ListedFile[], limits: SiteLimits): void {
  if (!files.some(({ path }) => path === "index.html")) throw new SiteBuildError("the build did not produce an index.html");
  if (files.length > limits.maxFiles) throw new SiteBuildError(`the build has ${files.length} files, the limit is ${limits.maxFiles}`);
  const total = files.reduce((sum, { size }) => sum + size, 0);
  if (total > limits.maxBytes) throw new SiteBuildError(`the build is ${total} bytes, the limit is ${limits.maxBytes}`);
}

export async function collectDist(sandbox: BuildSandbox, limits: SiteLimits = SITE_LIMITS): Promise<SiteFile[]> {
  const listing = await sandbox.exec(LIST_COMMAND, { timeoutMs: 30_000 });
  if (listing.exitCode !== 0) throw new SiteBuildError("the build output could not be listed", listing.stderr);
  const listed = parseDistListing(listing.stdout);
  checkListing(listed, limits);
  const files: SiteFile[] = [];
  for (let start = 0; start < listed.length; start += READ_AT_ONCE) {
    const batch = listed.slice(start, start + READ_AT_ONCE);
    const read = batch.map(async ({ path }) => {
      const bytes = await sandbox.readBytes(`${DIST}/${path}`);
      return { path, bytes, sha1: sha1Of(bytes) };
    });
    files.push(...(await Promise.all(read)));
  }
  return files;
}

export async function buildSite(sandbox: BuildSandbox, limits: SiteLimits = SITE_LIMITS): Promise<SiteFile[]> {
  const build = await sandbox.exec(BUILD_COMMAND, { timeoutMs: BUILD_TIMEOUT_MS, env: { NODE_ENV: "production" } });
  if (build.exitCode !== 0) {
    throw new SiteBuildError("the production build failed", `${build.stdout}\n${build.stderr}`.trim().slice(-LOG_CHARS));
  }
  return collectDist(sandbox, limits);
}
