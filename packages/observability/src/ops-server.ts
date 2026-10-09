import type { Registry } from "prom-client";

export type ReadyCheck = () => Promise<unknown>;

export type OpsOptions = { registry: Registry; checks: Record<string, ReadyCheck>; timeoutMs?: number };

async function passes(check: ReadyCheck, timeoutMs: number): Promise<boolean> {
  const late = Bun.sleep(timeoutMs).then(() => false);
  const answer = check().then(
    () => true,
    () => false,
  );
  return Promise.race([answer, late]);
}

export function opsHandler({ registry, checks, timeoutMs = 2_000 }: OpsOptions) {
  return async (request: Request): Promise<Response> => {
    const { pathname } = new URL(request.url);
    if (pathname === "/health") return Response.json({ ok: true });
    if (pathname === "/metrics") return new Response(await registry.metrics(), { headers: { "content-type": registry.contentType } });
    if (pathname !== "/ready") return new Response("not found", { status: 404 });
    const entries = await Promise.all(Object.entries(checks).map(async ([name, check]) => [name, await passes(check, timeoutMs)] as const));
    const ok = entries.every(([, passed]) => passed);
    return Response.json({ ok, checks: Object.fromEntries(entries) }, { status: ok ? 200 : 503 });
  };
}

export const startOpsServer = (port: number, options: OpsOptions) => Bun.serve({ port, fetch: opsHandler(options) });
