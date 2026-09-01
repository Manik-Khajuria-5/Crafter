import { CommandExitError, FileType, NotFoundError, Sandbox as E2B } from "e2b";
import { relativeToRoot, resolveInRoot } from "./paths";
import { CommandAbortedError, SandboxGoneError, type ExecOptions, type ExecResult, type FileEntry, type Sandbox } from "./types";

export const PROJECT_ROOT = "/home/user/app";

export type E2BConnectOptions = { apiKey?: string; root?: string };

export type E2BCreateOptions = E2BConnectOptions & {
  template: string;
  timeoutMs?: number;
  metadata?: Record<string, string>;
};

export class E2BSandbox implements Sandbox {
  private constructor(
    private readonly sandbox: E2B,
    readonly root: string,
  ) {}

  static async create(options: E2BCreateOptions): Promise<E2BSandbox> {
    const sandbox = await E2B.create(options.template, {
      ...(options.apiKey ? { apiKey: options.apiKey } : {}),
      timeoutMs: options.timeoutMs ?? 15 * 60 * 1000,
      ...(options.metadata ? { metadata: options.metadata } : {}),
    });
    return new E2BSandbox(sandbox, options.root ?? PROJECT_ROOT);
  }

  static async connect(id: string, options: E2BConnectOptions = {}): Promise<E2BSandbox> {
    try {
      const sandbox = await E2B.connect(id, options.apiKey ? { apiKey: options.apiKey } : {});
      return new E2BSandbox(sandbox, options.root ?? PROJECT_ROOT);
    } catch (error) {
      if (error instanceof NotFoundError) throw new SandboxGoneError(id);
      throw error;
    }
  }

  get id(): string {
    return this.sandbox.sandboxId;
  }

  readFile(path: string): Promise<string> {
    return this.sandbox.files.read(resolveInRoot(this.root, path));
  }

  async writeFile(path: string, content: string): Promise<void> {
    await this.sandbox.files.write(resolveInRoot(this.root, path), content);
  }

  readBytes(path: string): Promise<Uint8Array> {
    return this.sandbox.files.read(resolveInRoot(this.root, path), { format: "bytes" });
  }

  async writeBytes(path: string, content: Uint8Array): Promise<void> {
    await this.sandbox.files.write(resolveInRoot(this.root, path), new Blob([new Uint8Array(content)]));
  }

  exists(path: string): Promise<boolean> {
    return this.sandbox.files.exists(resolveInRoot(this.root, path));
  }

  async list(path: string, depth = 1): Promise<FileEntry[]> {
    const entries = await this.sandbox.files.list(resolveInRoot(this.root, path), { depth });
    return entries.map((entry) => ({
      name: entry.name,
      path: relativeToRoot(this.root, entry.path),
      type: entry.type === FileType.DIR ? "dir" : "file",
    }));
  }

  remove(path: string): Promise<void> {
    return this.sandbox.files.remove(resolveInRoot(this.root, path));
  }

  async exec(command: string, options: ExecOptions = {}): Promise<ExecResult> {
    if (options.signal?.aborted) throw new CommandAbortedError(command);
    const handle = await this.sandbox.commands.run(command, {
      background: true,
      cwd: options.cwd ? resolveInRoot(this.root, options.cwd) : this.root,
      timeoutMs: options.timeoutMs ?? 120_000,
      ...(options.env ? { envs: options.env } : {}),
    });
    const abort = () => void handle.kill();
    options.signal?.addEventListener("abort", abort, { once: true });
    try {
      const result = await handle.wait();
      return { exitCode: result.exitCode, stdout: result.stdout, stderr: result.stderr };
    } catch (error) {
      if (options.signal?.aborted) throw new CommandAbortedError(command);
      if (error instanceof CommandExitError) {
        return { exitCode: error.exitCode, stdout: error.stdout, stderr: error.stderr };
      }
      throw error;
    } finally {
      options.signal?.removeEventListener("abort", abort);
    }
  }

  hostFor(port: number): string {
    return `https://${this.sandbox.getHost(port)}`;
  }

  keepAlive(timeoutMs: number): Promise<void> {
    return this.sandbox.setTimeout(timeoutMs);
  }

  async kill(): Promise<void> {
    await this.sandbox.kill();
  }
}
