import { NotFoundError, Sandbox } from "e2b";
import { MAX_FILE_BYTES, WorkspaceFileMissingError, WorkspaceUnavailableError, type WorkspaceFile, type WorkspaceGateway } from "./gateway";

export const PROJECT_ROOT = "/home/user/app";

const LIST_FILES = "git ls-files -z --cached --others --exclude-standard | xargs -0 -r stat --format='%s %n'";

const WORKING_DIFF = "git add -A -N . && git -c core.quotepath=off diff HEAD";
const commitDiff = (sha: string) => `git -c core.quotepath=off show --format= ${sha}`;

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
