import { posix } from "node:path";

export type WorkspaceFile = { path: string; size?: number };

export interface WorkspaceGateway {
  files(sandboxId: string): Promise<WorkspaceFile[]>;
  read(sandboxId: string, path: string): Promise<string>;
  diff(sandboxId: string, commit?: string): Promise<string>;
  previewStatus(sandboxId: string): Promise<PreviewStatus>;
  restartPreview(sandboxId: string): Promise<PreviewStatus>;
}

export type PreviewStatus = { running: boolean; url: string; log: string };

export const COMMIT_SHA = /^[0-9a-f]{7,40}$/;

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
  readonly diffs = new Map<string, string>();
  readonly previews = new Map<string, PreviewStatus>();
  restarts = 0;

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

  async diff(sandboxId: string, commit = "working"): Promise<string> {
    this.sandbox(sandboxId);
    return this.diffs.get(`${sandboxId}:${commit}`) ?? "";
  }

  async previewStatus(sandboxId: string): Promise<PreviewStatus> {
    this.sandbox(sandboxId);
    return this.previews.get(sandboxId) ?? { running: false, url: `https://5173-${sandboxId}.test`, log: "" };
  }

  async restartPreview(sandboxId: string): Promise<PreviewStatus> {
    this.restarts += 1;
    const status = { ...(await this.previewStatus(sandboxId)), running: true };
    this.previews.set(sandboxId, status);
    return status;
  }
}

export const noWorkspaces: WorkspaceGateway = {
  files: async () => {
    throw new WorkspaceUnavailableError("sandboxes are not configured");
  },
  read: async () => {
    throw new WorkspaceUnavailableError("sandboxes are not configured");
  },
  diff: async () => {
    throw new WorkspaceUnavailableError("sandboxes are not configured");
  },
  previewStatus: async () => {
    throw new WorkspaceUnavailableError("sandboxes are not configured");
  },
  restartPreview: async () => {
    throw new WorkspaceUnavailableError("sandboxes are not configured");
  },
};
