import type { Redis } from "ioredis";

export type Bucket = { capacity: number; perMinute: number };

export type Verdict = { allowed: boolean; retryAfterMs: number };

export interface RateLimiter {
  take(key: string, bucket: Bucket): Promise<Verdict>;
}

const TAKE = `
local capacity = tonumber(ARGV[1])
local per_ms = tonumber(ARGV[2])
local clock = redis.call("time")
local now = clock[1] * 1000 + math.floor(clock[2] / 1000)
local state = redis.call("hmget", KEYS[1], "tokens", "at")
local tokens = tonumber(state[1]) or capacity
local at = tonumber(state[2]) or now
tokens = math.min(capacity, tokens + math.max(0, now - at) * per_ms)
local wait = 0
if tokens >= 1 then tokens = tokens - 1 else wait = math.ceil((1 - tokens) / per_ms) end
redis.call("hset", KEYS[1], "tokens", tostring(tokens), "at", tostring(now))
redis.call("pexpire", KEYS[1], math.ceil(capacity / per_ms) + 1000)
return wait`;

const perMs = ({ perMinute }: Bucket) => perMinute / 60_000;

const verdict = (retryAfterMs: number): Verdict => ({ allowed: retryAfterMs === 0, retryAfterMs });

export class RedisRateLimiter implements RateLimiter {
  constructor(private readonly redis: Redis) {}

  async take(key: string, bucket: Bucket): Promise<Verdict> {
    return verdict(Number(await this.redis.eval(TAKE, 1, `rate:${key}`, String(bucket.capacity), String(perMs(bucket)))));
  }
}

export class MemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, { tokens: number; at: number }>();

  constructor(private readonly now = () => Date.now()) {}

  async take(key: string, bucket: Bucket): Promise<Verdict> {
    const now = this.now();
    const state = this.buckets.get(key) ?? { tokens: bucket.capacity, at: now };
    const tokens = Math.min(bucket.capacity, state.tokens + (now - state.at) * perMs(bucket));
    const allowed = tokens >= 1;
    this.buckets.set(key, { tokens: allowed ? tokens - 1 : tokens, at: now });
    return verdict(allowed ? 0 : Math.ceil((1 - tokens) / perMs(bucket)));
  }
}
