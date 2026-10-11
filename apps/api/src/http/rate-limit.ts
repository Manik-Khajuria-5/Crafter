import type { Bucket, RateLimiter } from "@crafter/queue";
import type { Logger } from "@crafter/shared";
import { Elysia } from "elysia";
import { HttpError } from "./errors";

type Rule = { name: string; method?: string; path: RegExp; bucket: Bucket };

export const RATE_RULES: Rule[] = [
  { name: "sign-in", method: "POST", path: /^\/api\/auth\/sign-(in|up)\b/, bucket: { capacity: 10, perMinute: 10 } },
  { name: "guest", method: "POST", path: /^\/access\/guest$/, bucket: { capacity: 10, perMinute: 5 } },
  { name: "key", method: "POST", path: /^\/settings\/key$/, bucket: { capacity: 5, perMinute: 5 } },
  { name: "build", method: "POST", path: /^\/projects\/[^/]+\/(runs|rewind|publish)$/, bucket: { capacity: 10, perMinute: 10 } },
  { name: "general", path: /^(?!\/health$)/, bucket: { capacity: 300, perMinute: 300 } },
];

export type RateLimitOptions = { limiter: RateLimiter; logger: Logger; proxyHops?: number };

export function clientAddress(forwarded: string | null, socket: string | undefined, proxyHops = 0): string {
  if (proxyHops > 0 && forwarded) {
    const chain = forwarded.split(",").map((part) => part.trim());
    return chain[Math.max(0, chain.length - proxyHops)] || "unknown";
  }
  return socket ?? "unknown";
}

export const rateLimit = ({ limiter, logger, proxyHops = 0 }: RateLimitOptions) =>
  new Elysia({ name: "rate-limit" }).onRequest(async ({ request, server, set }) => {
    if (request.method === "OPTIONS") return;
    const path = new URL(request.url).pathname.replace(/(?<=.)\/+$/, "");
    const rule = RATE_RULES.find(({ method, path: pattern }) => (!method || method === request.method) && pattern.test(path));
    if (!rule) return;
    const address = clientAddress(request.headers.get("x-forwarded-for"), server?.requestIP(request)?.address, proxyHops);
    const verdict = await limiter.take(`${rule.name}:${address}`, rule.bucket).catch((error: unknown) => {
      logger.warn({ err: error }, "rate limiter is unavailable, letting the request through");
      return { allowed: true, retryAfterMs: 0 };
    });
    if (verdict.allowed) return;
    set.headers["retry-after"] = String(Math.ceil(verdict.retryAfterMs / 1_000));
    throw new HttpError(429, "rate_limited", "too many requests, wait a moment and try again");
  });
