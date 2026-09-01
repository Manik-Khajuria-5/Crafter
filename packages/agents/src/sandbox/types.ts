export type ExecResult = { exitCode: number; stdout: string; stderr: string };

export type ExecOptions = {
  cwd?: string;
  timeoutMs?: number;
  env?: Record<string, string>;
  signal?: AbortSignal;
};

export class CommandAbortedError extends Error {
  constructor(command: string) {
    super(`command aborted: ${command}`);
    this.name = "CommandAbortedError";
  }
}

export class SandboxGoneError extends Error {
  constructor(id: string) {
    super(`sandbox ${id} no longer exists`);
    this.name = "SandboxGoneError";
  }
}

export type FileEntry = { name: string; path: string; type: "file" | "dir" };

export interface Sandbox {
  readonly id: string;
  readonly root: string;
  readFile(path: string): Promise<string>;
  writeFile(path: string, content: string): Promise<void>;
  readBytes(path: string): Promise<Uint8Array>;
  writeBytes(path: string, content: Uint8Array): Promise<void>;
  exists(path: string): Promise<boolean>;
  list(path: string, depth?: number): Promise<FileEntry[]>;
  remove(path: string): Promise<void>;
  exec(command: string, options?: ExecOptions): Promise<ExecResult>;
  hostFor(port: number): string;
  keepAlive(timeoutMs: number): Promise<void>;
  kill(): Promise<void>;
}
