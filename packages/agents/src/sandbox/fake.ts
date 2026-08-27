import { posix } from "node:path";
import { relativeToRoot, resolveInRoot } from "./paths";
import { CommandAbortedError, type ExecOptions, type ExecResult, type FileEntry, type Sandbox } from "./types";

type ExecHandler = (command: string, options: ExecOptions) => ExecResult | Promise<ExecResult>;

export class FakeSandbox implements Sandbox {
  readonly id: string;
  readonly root = "/workspace";
  readonly files = new Map<string, string>();
  readonly commands: { command: string; options: ExecOptions }[] = [];
  killed = false;
  timeoutMs = 0;
  private readonly handlers: { match: RegExp; handler: ExecHandler }[] = [];

  constructor(files: Record<string, string> = {}, id = "fake-sandbox") {
    this.id = id;
    for (const [path, content] of Object.entries(files)) this.files.set(resolveInRoot(this.root, path), content);
  }

  onExec(match: RegExp | string, handler: ExecHandler | ExecResult): this {
    const pattern = typeof match === "string" ? new RegExp(`^${match.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) : match;
    this.handlers.push({ match: pattern, handler: typeof handler === "function" ? handler : () => handler });
    return this;
  }

  file(path: string): string | undefined {
    return this.files.get(resolveInRoot(this.root, path));
  }

  async readFile(path: string): Promise<string> {
    const content = this.files.get(resolveInRoot(this.root, path));
    if (content === undefined) throw new Error(`file not found: ${path}`);
    return content;
  }

  async writeFile(path: string, content: string): Promise<void> {
    this.files.set(resolveInRoot(this.root, path), content);
  }

  async readBytes(path: string): Promise<Uint8Array> {
    return Buffer.from(await this.readFile(path), "latin1");
  }

  async writeBytes(path: string, content: Uint8Array): Promise<void> {
    await this.writeFile(path, Buffer.from(content).toString("latin1"));
  }

  async exists(path: string): Promise<boolean> {
    const target = resolveInRoot(this.root, path);
    return this.files.has(target) || [...this.files.keys()].some((key) => key.startsWith(`${target}/`));
  }

  async list(path: string, depth = 1): Promise<FileEntry[]> {
    const base = resolveInRoot(this.root, path);
    const entries = new Map<string, FileEntry>();
    for (const key of this.files.keys()) {
      if (!key.startsWith(`${base}/`)) continue;
      const parts = posix.relative(base, key).split("/");
      for (let level = 1; level <= Math.min(depth, parts.length); level += 1) {
        const absolute = posix.join(base, ...parts.slice(0, level));
        if (entries.has(absolute)) continue;
        entries.set(absolute, {
          name: parts[level - 1]!,
          path: relativeToRoot(this.root, absolute),
          type: level === parts.length ? "file" : "dir",
        });
      }
    }
    return [...entries.values()].sort((a, b) => a.path.localeCompare(b.path));
  }

  async remove(path: string): Promise<void> {
    const target = resolveInRoot(this.root, path);
    for (const key of [...this.files.keys()]) {
      if (key === target || key.startsWith(`${target}/`)) this.files.delete(key);
    }
  }

  async exec(command: string, options: ExecOptions = {}): Promise<ExecResult> {
    this.commands.push({ command, options });
    if (options.signal?.aborted) throw new CommandAbortedError(command);
    const found = this.handlers.find((entry) => entry.match.test(command));
    if (!found) return { exitCode: 127, stdout: "", stderr: `fake sandbox: no handler for "${command}"` };
    return found.handler(command, options);
  }

  hostFor(port: number): string {
    return `https://${port}-${this.id}.sandbox.test`;
  }

  async keepAlive(timeoutMs: number): Promise<void> {
    this.timeoutMs = timeoutMs;
  }

  async kill(): Promise<void> {
    this.killed = true;
  }
}
