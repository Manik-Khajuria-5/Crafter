import { relativeToRoot, resolveInRoot } from "./paths";
import type { ExecOptions, ExecResult, FileEntry, Sandbox } from "./types";

export class ScopedSandbox implements Sandbox {
  readonly root: string;

  constructor(
    private readonly inner: Sandbox,
    directory: string,
  ) {
    this.root = resolveInRoot(inner.root, directory);
  }

  get id(): string {
    return this.inner.id;
  }

  private at(path: string): string {
    return resolveInRoot(this.root, path);
  }

  readFile(path: string): Promise<string> {
    return this.inner.readFile(this.at(path));
  }

  writeFile(path: string, content: string): Promise<void> {
    return this.inner.writeFile(this.at(path), content);
  }

  readBytes(path: string): Promise<Uint8Array> {
    return this.inner.readBytes(this.at(path));
  }

  writeBytes(path: string, content: Uint8Array): Promise<void> {
    return this.inner.writeBytes(this.at(path), content);
  }

  exists(path: string): Promise<boolean> {
    return this.inner.exists(this.at(path));
  }

  async list(path: string, depth?: number): Promise<FileEntry[]> {
    const entries = await this.inner.list(this.at(path), depth);
    return entries.map((entry) => ({ ...entry, path: relativeToRoot(this.root, resolveInRoot(this.inner.root, entry.path)) }));
  }

  remove(path: string): Promise<void> {
    return this.inner.remove(this.at(path));
  }

  exec(command: string, options: ExecOptions = {}): Promise<ExecResult> {
    return this.inner.exec(command, { ...options, cwd: this.at(options.cwd ?? ".") });
  }

  hostFor(port: number): string {
    return this.inner.hostFor(port);
  }

  keepAlive(timeoutMs: number): Promise<void> {
    return this.inner.keepAlive(timeoutMs);
  }

  async kill(): Promise<void> {
    throw new Error("a scoped sandbox cannot be killed");
  }
}
