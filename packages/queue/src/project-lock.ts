import type { Redis } from "ioredis";

export interface ProjectLock {
  acquire(projectId: string, runId: string): Promise<boolean>;
  claim(projectId: string, runId: string): Promise<boolean>;
  refresh(projectId: string, runId: string): Promise<boolean>;
  release(projectId: string, runId: string): Promise<void>;
  holder(projectId: string): Promise<string | null>;
}

export const PROJECT_LOCK_TTL_MS = 5 * 60 * 1000;

export const projectLockKey = (projectId: string) => `lock:project:${projectId}`;

const RELEASE = `if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end`;
const CLAIM = `local held = redis.call("get", KEYS[1]) if held == false or held == ARGV[1] then redis.call("set", KEYS[1], ARGV[1], "PX", ARGV[2]) return 1 else return 0 end`;
const REFRESH = `if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("pexpire", KEYS[1], ARGV[2]) else return 0 end`;

export class RedisProjectLock implements ProjectLock {
  constructor(
    private readonly redis: Redis,
    private readonly ttlMs = PROJECT_LOCK_TTL_MS,
  ) {}

  async acquire(projectId: string, runId: string): Promise<boolean> {
    return (await this.redis.set(projectLockKey(projectId), runId, "PX", this.ttlMs, "NX")) === "OK";
  }

  async claim(projectId: string, runId: string): Promise<boolean> {
    return (await this.redis.eval(CLAIM, 1, projectLockKey(projectId), runId, String(this.ttlMs))) === 1;
  }

  async refresh(projectId: string, runId: string): Promise<boolean> {
    return (await this.redis.eval(REFRESH, 1, projectLockKey(projectId), runId, String(this.ttlMs))) === 1;
  }

  async release(projectId: string, runId: string): Promise<void> {
    await this.redis.eval(RELEASE, 1, projectLockKey(projectId), runId);
  }

  holder(projectId: string): Promise<string | null> {
    return this.redis.get(projectLockKey(projectId));
  }
}

export class MemoryProjectLock implements ProjectLock {
  private readonly holders = new Map<string, { runId: string; expiresAt: number }>();

  constructor(
    private readonly ttlMs = PROJECT_LOCK_TTL_MS,
    private readonly now = () => Date.now(),
  ) {}

  private current(projectId: string) {
    const entry = this.holders.get(projectId);
    if (entry && entry.expiresAt <= this.now()) this.holders.delete(projectId);
    return this.holders.get(projectId);
  }

  async acquire(projectId: string, runId: string): Promise<boolean> {
    if (this.current(projectId)) return false;
    this.holders.set(projectId, { runId, expiresAt: this.now() + this.ttlMs });
    return true;
  }

  async claim(projectId: string, runId: string): Promise<boolean> {
    const held = this.current(projectId);
    if (held && held.runId !== runId) return false;
    this.holders.set(projectId, { runId, expiresAt: this.now() + this.ttlMs });
    return true;
  }

  async refresh(projectId: string, runId: string): Promise<boolean> {
    if (this.current(projectId)?.runId !== runId) return false;
    this.holders.set(projectId, { runId, expiresAt: this.now() + this.ttlMs });
    return true;
  }

  async release(projectId: string, runId: string): Promise<void> {
    if (this.current(projectId)?.runId === runId) this.holders.delete(projectId);
  }

  async holder(projectId: string): Promise<string | null> {
    return this.current(projectId)?.runId ?? null;
  }
}
