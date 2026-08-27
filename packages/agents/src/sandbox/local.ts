import { mkdir, mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { relativeToRoot, resolveInRoot } from "./paths";
import { CommandAbortedError, type ExecOptions, type ExecResult, type FileEntry, type Sandbox } from "./types";

export type CommandStub = { match: RegExp; result: ExecResult };

const GIT_ENV = { GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null", GIT_TERMINAL_PROMPT: "0" };

export class LocalSandbox implements Sandbox {
  readonly commands: string[] = [];
  killed = false;
  timeoutMs = 0;

  private constructor(
    readonly id: string,
    readonly root: string,
    private readonly stubs: CommandStub[],
  ) {}

  static async create(files: Record<string, string> = {}, options: { id?: string; stubs?: CommandStub[] } = {}): Promise<LocalSandbox> {
    const root = await mkdtemp(join(tmpdir(), "crafter-sandbox-"));
    const sandbox = new LocalSandbox(options.id ?? "local-sandbox", root, options.stubs ?? []);
    for (const [path, content] of Object.entries(files)) await sandbox.writeFile(path, content);
    return sandbox;
  }

  readFile(path: string): Promise<string> {
    return Bun.file(resolveInRoot(this.root, path)).text();
  }

  async writeFile(path: string, content: string): Promise<void> {
    const target = resolveInRoot(this.root, path);
    await mkdir(dirname(target), { recursive: true });
    await Bun.write(target, content);
  }

  readBytes(path: string): Promise<Uint8Array> {
    return Bun.file(resolveInRoot(this.root, path)).bytes();
  }

  async writeBytes(path: string, content: Uint8Array): Promise<void> {
    const target = resolveInRoot(this.root, path);
    await mkdir(dirname(target), { recursive: true });
    await Bun.write(target, content);
  }

  async exists(path: string): Promise<boolean> {
    return stat(resolveInRoot(this.root, path)).then(() => true, () => false);
  }

  async list(path: string, depth = 1): Promise<FileEntry[]> {
    const base = resolveInRoot(this.root, path);
    const entries: FileEntry[] = [];
    for (const entry of await readdir(base, { withFileTypes: true })) {
      const absolute = join(base, entry.name);
      entries.push({ name: entry.name, path: relativeToRoot(this.root, absolute), type: entry.isDirectory() ? "dir" : "file" });
      if (entry.isDirectory() && depth > 1) entries.push(...(await this.list(absolute, depth - 1)));
    }
    return entries;
  }

  remove(path: string): Promise<void> {
    return rm(resolveInRoot(this.root, path), { recursive: true, force: true });
  }

  async exec(command: string, options: ExecOptions = {}): Promise<ExecResult> {
    this.commands.push(command);
    if (options.signal?.aborted) throw new CommandAbortedError(command);
    const stub = this.stubs.find((entry) => entry.match.test(command));
    if (stub) return stub.result;
    const child = Bun.spawn(["sh", "-c", command], {
      cwd: options.cwd ? resolveInRoot(this.root, options.cwd) : this.root,
      env: { ...process.env, ...GIT_ENV, ...options.env },
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, stderr, exitCode] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
    return { exitCode, stdout, stderr };
  }

  hostFor(port: number): string {
    return `https://${port}-${this.id}.sandbox.test`;
  }

  async keepAlive(timeoutMs: number): Promise<void> {
    this.timeoutMs = timeoutMs;
  }

  async kill(): Promise<void> {
    this.killed = true;
    await rm(this.root, { recursive: true, force: true });
  }
}
