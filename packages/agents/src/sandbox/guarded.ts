import type { ExecOptions, ExecResult, FileEntry, Sandbox } from "./types";

export type SandboxLimits = { execMs: number; aliveMs: number; fileBytes: number; outputChars: number };

export const SANDBOX_LIMITS: SandboxLimits = {
  execMs: 10 * 60_000,
  aliveMs: 60 * 60_000,
  fileBytes: 5 * 1024 * 1024,
  outputChars: 2_000_000,
};

export class SandboxPolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SandboxPolicyError";
  }
}

const SECRET_NAME = /(KEY|TOKEN|SECRET|PASSWORD|DATABASE_URL|REDIS_URL)/;
const SECRET_CHARS = 12;

export function secretsIn(env: Record<string, string | undefined>): string[] {
  return Object.entries(env).flatMap(([name, value]) => (SECRET_NAME.test(name) && value && value.length >= SECRET_CHARS ? [value] : []));
}

const clip = (text: string, limit: number) => (text.length > limit ? `${text.slice(0, limit)}\n[output cut]` : text);

export class GuardedSandbox implements Sandbox {
  constructor(
    private readonly inner: Sandbox,
    private readonly secrets: string[],
    private readonly limits: SandboxLimits = SANDBOX_LIMITS,
  ) {}

  get id(): string {
    return this.inner.id;
  }

  get root(): string {
    return this.inner.root;
  }

  private refuseSecrets(...texts: string[]): void {
    const leaks = texts.some((text) => this.secrets.some((secret) => text.includes(secret)));
    if (leaks) throw new SandboxPolicyError("refused: this would copy a server secret into the sandbox");
  }

  readFile(path: string): Promise<string> {
    return this.inner.readFile(path);
  }

  async writeFile(path: string, content: string): Promise<void> {
    const size = Buffer.byteLength(content);
    if (size > this.limits.fileBytes) throw new SandboxPolicyError(`refused: ${path} is ${size} bytes, the limit is ${this.limits.fileBytes}`);
    this.refuseSecrets(content);
    await this.inner.writeFile(path, content);
  }

  readBytes(path: string): Promise<Uint8Array> {
    return this.inner.readBytes(path);
  }

  writeBytes(path: string, content: Uint8Array): Promise<void> {
    return this.inner.writeBytes(path, content);
  }

  exists(path: string): Promise<boolean> {
    return this.inner.exists(path);
  }

  list(path: string, depth?: number): Promise<FileEntry[]> {
    return this.inner.list(path, depth);
  }

  remove(path: string): Promise<void> {
    return this.inner.remove(path);
  }

  async exec(command: string, options: ExecOptions = {}): Promise<ExecResult> {
    this.refuseSecrets(command, ...Object.values(options.env ?? {}));
    const { execMs, outputChars } = this.limits;
    const timeoutMs = options.timeoutMs === undefined ? {} : { timeoutMs: Math.min(options.timeoutMs, execMs) };
    const { exitCode, stdout, stderr } = await this.inner.exec(command, { ...options, ...timeoutMs });
    return { exitCode, stdout: clip(stdout, outputChars), stderr: clip(stderr, outputChars) };
  }

  hostFor(port: number): string {
    return this.inner.hostFor(port);
  }

  keepAlive(timeoutMs: number): Promise<void> {
    return this.inner.keepAlive(Math.min(timeoutMs, this.limits.aliveMs));
  }

  kill(): Promise<void> {
    return this.inner.kill();
  }
}
