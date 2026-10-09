import type { HttpObservation } from "@crafter/observability";
import type { Logger } from "@crafter/shared";
import { Elysia } from "elysia";

const SAFE_ID = /^[\w-]{8,64}$/;
const QUIET = new Set(["/health", "/ready", "/metrics"]);
const RUN_PATH = /^\/runs\/([0-9a-f-]{36})/;

const started = new WeakMap<Request, { id: string; at: number }>();

export function requestId(request: Request): string {
  const known = started.get(request);
  if (known) return known.id;
  const given = request.headers.get("x-request-id");
  const id = given && SAFE_ID.test(given) ? given : crypto.randomUUID();
  started.set(request, { id, at: performance.now() });
  return id;
}

export const requestLog = (logger: Logger, observe?: (seen: HttpObservation) => void) =>
  new Elysia({ name: "request-log" })
    .onRequest(({ request, set }) => {
      set.headers["x-request-id"] = requestId(request);
    })
    .onAfterResponse({ as: "global" }, ({ request, set, route }) => {
      const { pathname } = new URL(request.url);
      if (QUIET.has(pathname)) return;
      const begun = started.get(request);
      const runId = RUN_PATH.exec(pathname)?.[1];
      const ms = begun ? Math.round(performance.now() - begun.at) : undefined;
      const { method } = request;
      const status = Number(set.status ?? 200);
      observe?.({ method, route: route || "unmatched", status, seconds: (ms ?? 0) / 1_000 });
      logger.info({ requestId: begun?.id, method, path: pathname, status, ms, ...(runId ? { runId } : {}) }, "request");
    });
