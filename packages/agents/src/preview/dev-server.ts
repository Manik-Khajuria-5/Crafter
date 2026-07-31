import type { Sandbox } from "../sandbox/types";

export const DEV_PORT = 5173;
export const DEV_LOG = "/tmp/crafter-dev.log";

export type DevServerOptions = {
  port?: number;
  logPath?: string;
  startTimeoutMs?: number;
  pollMs?: number;
  sleep?: (ms: number) => Promise<void>;
};

export class DevServerError extends Error {
  constructor(
    message: string,
    readonly log: string,
  ) {
    super(message);
    this.name = "DevServerError";
  }
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class DevServer {
  readonly port: number;
  readonly logPath: string;
  private readonly startTimeoutMs: number;
  private readonly pollMs: number;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(
    private readonly sandbox: Sandbox,
    options: DevServerOptions = {},
  ) {
    this.port = options.port ?? DEV_PORT;
    this.logPath = options.logPath ?? DEV_LOG;
    this.startTimeoutMs = options.startTimeoutMs ?? 60_000;
    this.pollMs = options.pollMs ?? 500;
    this.sleep = options.sleep ?? defaultSleep;
  }

  get url(): string {
    return this.sandbox.hostFor(this.port);
  }

  async isUp(): Promise<boolean> {
    const probe = await this.sandbox.exec(
      `curl -s -o /dev/null -w "%{http_code}" http://localhost:${this.port}/`,
      { timeoutMs: 5_000 },
    );
    return probe.exitCode === 0 && /^[23]\d\d$/.test(probe.stdout.trim());
  }

  async ensureRunning(): Promise<string> {
    const managed = (await this.sandbox.exec(`test -f ${this.logPath}`)).exitCode === 0;
    if (managed && (await this.isUp())) return this.url;
    return this.start();
  }

  async start(): Promise<string> {
    await this.sandbox.exec(`pkill -f "node .*vite" || true`);
    await this.sandbox.exec(
      `nohup npm run dev -- --host 0.0.0.0 --port ${this.port} --strictPort > ${this.logPath} 2>&1 < /dev/null &`,
    );
    await this.waitUntilUp();
    return this.url;
  }

  async logTail(lines = 40): Promise<string> {
    const result = await this.sandbox.exec(`tail -n ${lines} ${this.logPath}`);
    return result.exitCode === 0 ? result.stdout : "";
  }

  private async waitUntilUp(): Promise<void> {
    const attempts = Math.max(1, Math.ceil(this.startTimeoutMs / this.pollMs));
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      if (await this.isUp()) return;
      await this.sleep(this.pollMs);
    }
    throw new DevServerError(
      `dev server did not answer on port ${this.port} within ${this.startTimeoutMs}ms`,
      await this.logTail(),
    );
  }
}
