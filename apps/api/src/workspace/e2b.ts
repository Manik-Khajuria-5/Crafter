import { NotFoundError, Sandbox } from "e2b";
import { MAX_FILE_BYTES, type PreviewStatus, WorkspaceFileMissingError, WorkspaceUnavailableError, type WorkspaceFile, type WorkspaceGateway } from "./gateway";

export const PROJECT_ROOT = "/home/user/app";

const LIST_FILES = "git ls-files -z --cached --others --exclude-standard | xargs -0 -r stat --format='%s %n'";

const WORKING_DIFF = "git add -A -N . && git -c core.quotepath=off diff HEAD";
const commitDiff = (sha: string) => `git -c core.quotepath=off show --format= ${sha}`;

export const DEV_PORT = 5173;
export const DEV_LOG = "/tmp/crafter-dev.log";
const PROBE = `curl -s -o /dev/null -w "%{http_code}" http://localhost:${DEV_PORT}/`;
const START_DEV = `pkill -f "node .*vite" || true; nohup npm run dev -- --host 0.0.0.0 --port ${DEV_PORT} --strictPort > ${DEV_LOG} 2>&1 < /dev/null &`;
const KEEP_ALIVE_MS = 30 * 60 * 1000;

export function parseListing(stdout: string): WorkspaceFile[] {
  return stdout
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const space = line.indexOf(" ");
      return { size: Number(line.slice(0, space)), path: line.slice(space + 1) };
    })
    .sort((a, b) => a.path.localeCompare(b.path));
}

export class E2BWorkspaces implements WorkspaceGateway {
  constructor(private readonly apiKey: string) {}

  private async connect(sandboxId: string): Promise<Sandbox> {
    try {
      return await Sandbox.connect(sandboxId, { apiKey: this.apiKey });
    } catch (error) {
      throw new WorkspaceUnavailableError(error instanceof Error ? error.message : undefined);
    }
  }

  async files(sandboxId: string): Promise<WorkspaceFile[]> {
    const sandbox = await this.connect(sandboxId);
    const result = await sandbox.commands.run(LIST_FILES, { cwd: PROJECT_ROOT, timeoutMs: 15_000 });
    return parseListing(result.stdout);
  }

  async diff(sandboxId: string, commit?: string): Promise<string> {
    const sandbox = await this.connect(sandboxId);
    const result = await sandbox.commands.run(commit ? commitDiff(commit) : WORKING_DIFF, { cwd: PROJECT_ROOT, timeoutMs: 15_000 });
    return result.stdout;
  }

  private async status(sandbox: Sandbox): Promise<PreviewStatus> {
    const probe = await sandbox.commands.run(PROBE, { timeoutMs: 5_000 }).catch(() => undefined);
    const log = await sandbox.commands.run(`tail -n 60 ${DEV_LOG} 2>/dev/null || true`, { timeoutMs: 5_000 });
    return { running: /^[23]\d\d$/.test(probe?.stdout.trim() ?? ""), url: `https://${sandbox.getHost(DEV_PORT)}`, log: log.stdout };
  }

  async previewStatus(sandboxId: string): Promise<PreviewStatus> {
    return this.status(await this.connect(sandboxId));
  }

  async restartPreview(sandboxId: string, waitMs = 45_000): Promise<PreviewStatus> {
    const sandbox = await this.connect(sandboxId);
    await sandbox.setTimeout(KEEP_ALIVE_MS);
    await sandbox.commands.run(START_DEV, { cwd: PROJECT_ROOT, timeoutMs: 10_000 });
    const deadline = Date.now() + waitMs;
    let status = await this.status(sandbox);
    while (!status.running && Date.now() < deadline) {
      await Bun.sleep(1_000);
      status = await this.status(sandbox);
    }
    return status;
  }

  async read(sandboxId: string, path: string): Promise<string> {
    const sandbox = await this.connect(sandboxId);
    const full = `${PROJECT_ROOT}/${path}`;
    try {
      const info = await sandbox.files.getInfo(full);
      if (info.size > MAX_FILE_BYTES) return `file is too large to show (${info.size} bytes)`;
      return await sandbox.files.read(full);
    } catch (error) {
      if (error instanceof NotFoundError) throw new WorkspaceFileMissingError(path);
      throw error;
    }
  }
}
