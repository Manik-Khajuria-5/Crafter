import { z } from "zod";
import type { LiveSite, SiteHost } from "./host";
import type { SiteFile } from "./site";
import { sha1Of } from "./site";

export type VercelOptions = {
  token: string;
  domain: string;
  project?: string;
  teamId?: string;
  baseUrl?: string;
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
  sleep?: (ms: number) => Promise<void>;
  pollMs?: number;
  timeoutMs?: number;
};

export class VercelError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(`vercel: ${message}`);
    this.name = "VercelError";
  }
}

const deploymentSchema = z.object({ id: z.string(), readyState: z.string(), errorMessage: z.string().nullish() });
const errorSchema = z.object({ error: z.object({ code: z.string().default("unknown"), message: z.string().default("request failed") }) });

type Deployment = z.infer<typeof deploymentSchema>;

const FAILED_STATES = new Set(["ERROR", "CANCELED", "DELETED"]);
const UPLOADS_AT_ONCE = 6;

const ROUTING = new TextEncoder().encode(JSON.stringify({ rewrites: [{ source: "/(.*)", destination: "/index.html" }] }));
const ROUTING_FILE: SiteFile = { path: "vercel.json", bytes: ROUTING, sha1: sha1Of(ROUTING) };

const withRouting = (files: SiteFile[]) => [...files.filter(({ path }) => path !== ROUTING_FILE.path), ROUTING_FILE];

export class VercelHost implements SiteHost {
  private readonly send: (url: string, init: RequestInit) => Promise<Response>;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(private readonly options: VercelOptions) {
    this.send = options.fetch ?? ((url, init) => fetch(url, init));
    this.sleep = options.sleep ?? Bun.sleep;
  }

  private async call(method: string, path: string, init: { json?: unknown; bytes?: Uint8Array; headers?: Record<string, string> } = {}): Promise<unknown> {
    const url = new URL(path, this.options.baseUrl ?? "https://api.vercel.com");
    if (this.options.teamId) url.searchParams.set("teamId", this.options.teamId);
    const body = init.bytes ? new Blob([new Uint8Array(init.bytes)]) : init.json === undefined ? undefined : JSON.stringify(init.json);
    const response = await this.send(url.href, {
      method,
      headers: {
        authorization: `Bearer ${this.options.token}`,
        ...(init.json === undefined ? {} : { "content-type": "application/json" }),
        ...init.headers,
      },
      ...(body === undefined ? {} : { body }),
      signal: AbortSignal.timeout(60_000),
    });
    const payload: unknown = await response.json().catch(() => undefined);
    if (response.ok) return payload;
    const parsed = errorSchema.safeParse(payload);
    const { code, message } = parsed.success ? parsed.data.error : { code: "http_error", message: `request failed with ${response.status}` };
    throw new VercelError(response.status, code, message);
  }

  private async upload(files: SiteFile[]): Promise<void> {
    for (let start = 0; start < files.length; start += UPLOADS_AT_ONCE) {
      const batch = files.slice(start, start + UPLOADS_AT_ONCE);
      await Promise.all(
        batch.map(({ bytes, sha1 }) =>
          this.call("POST", "/v2/files", { bytes, headers: { "x-vercel-digest": sha1, "content-type": "application/octet-stream" } }),
        ),
      );
    }
  }

  private async waitUntilReady(deployment: Deployment): Promise<void> {
    const { pollMs = 1_000, timeoutMs = 120_000 } = this.options;
    let current = deployment;
    for (let waited = 0; current.readyState !== "READY"; waited += pollMs) {
      if (FAILED_STATES.has(current.readyState)) throw new VercelError(502, "deployment_failed", current.errorMessage ?? "the deployment failed");
      if (waited >= timeoutMs) throw new VercelError(504, "deployment_timeout", "the deployment took too long");
      await this.sleep(pollMs);
      current = deploymentSchema.parse(await this.call("GET", `/v13/deployments/${deployment.id}`));
    }
  }

  private hostname(slug: string): string {
    return `${slug}.${this.options.domain}`;
  }

  urlFor(slug: string): string {
    return `https://${this.hostname(slug)}`;
  }

  async publish(slug: string, files: SiteFile[]): Promise<LiveSite> {
    const all = withRouting(files);
    await this.upload(all);
    const created = await this.call("POST", "/v13/deployments?skipAutoDetectionConfirmation=1", {
      json: {
        name: this.options.project ?? "crafter-sites",
        files: all.map(({ path, sha1, bytes }) => ({ file: path, sha: sha1, size: bytes.length })),
        projectSettings: { framework: null, buildCommand: null, installCommand: null, outputDirectory: null },
        meta: { slug },
      },
    });
    const deployment = deploymentSchema.parse(created);
    try {
      await this.waitUntilReady(deployment);
      await this.call("POST", `/v2/deployments/${deployment.id}/aliases`, { json: { alias: this.hostname(slug) } });
    } catch (error) {
      await this.discard(deployment.id).catch(() => undefined);
      throw error;
    }
    return { url: this.urlFor(slug), deploymentId: deployment.id };
  }

  async takeDown(slug: string): Promise<void> {
    await this.removing(`/v2/aliases/${encodeURIComponent(this.hostname(slug))}`);
  }

  async discard(deploymentId: string): Promise<void> {
    await this.removing(`/v13/deployments/${encodeURIComponent(deploymentId)}`);
  }

  private async removing(path: string): Promise<void> {
    try {
      await this.call("DELETE", path);
    } catch (error) {
      if (!(error instanceof VercelError && error.status === 404)) throw error;
    }
  }
}
