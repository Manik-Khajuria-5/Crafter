import { posix } from "node:path";

export type WorkspaceFile = { path: string; size?: number };

export interface WorkspaceGateway {
  files(sandboxId: string): Promise<WorkspaceFile[]>;
  read(sandboxId: string, path: string): Promise<string>;
}

export class WorkspaceUnavailableError extends Error {
  constructor(message = "the project sandbox is not running") {
    super(message);
    this.name = "WorkspaceUnavailableError";
  }
}

export class WorkspaceFileMissingError extends Error {
  constructor(readonly path: string) {
    super(`file not found: ${path}`);
    this.name = "WorkspaceFileMissingError";
  }
}

export const MAX_FILE_BYTES = 512 * 1024;

export function cleanPath(input: string): string | undefined {
  if (!input || input.includes("\0") || input.startsWith("/")) return undefined;
  const normal = posix.normalize(input);
  if (normal === "." || normal.startsWith("../") || normal === "..") return undefined;
  return normal;
}

export class MemoryWorkspaces implements WorkspaceGateway {
  readonly sandboxes = new Map<string, Map<string, string>>();

  put(sandboxId: string, files: Record<string, string>): void {
    this.sandboxes.set(sandboxId, new Map(Object.entries(files)));
  }

  private sandbox(id: string): Map<string, string> {
    const files = this.sandboxes.get(id);
    if (!files) throw new WorkspaceUnavailableError();
    return files;
  }

  async files(sandboxId: string): Promise<WorkspaceFile[]> {
    return [...this.sandbox(sandboxId).entries()]
      .map(([path, content]) => ({ path, size: content.length }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  async read(sandboxId: string, path: string): Promise<string> {
    const content = this.sandbox(sandboxId).get(path);
    if (content === undefined) throw new WorkspaceFileMissingError(path);
    return content;
  }
}

export const noWorkspaces: WorkspaceGateway = {
  files: async () => {
    throw new WorkspaceUnavailableError("sandboxes are not configured");
  },
  read: async () => {
    throw new WorkspaceUnavailableError("sandboxes are not configured");
  },
};
