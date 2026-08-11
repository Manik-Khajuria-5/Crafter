import type { Redis } from "ioredis";

export interface RunControl {
  requestStop(runId: string): Promise<void>;
  onStop(runId: string, handler: () => void): Promise<() => Promise<void>>;
}

export const STOP_FLAG_TTL_MS = 60 * 60 * 1000;
export const stopFlagKey = (runId: string) => `stop:run:${runId}`;
export const runControlChannel = (runId: string) => `run:${runId}:control`;

export class RedisRunControl implements RunControl {
  constructor(
    private readonly redis: Redis,
    private readonly subscriber: Redis,
  ) {}

  async requestStop(runId: string): Promise<void> {
    await this.redis.set(stopFlagKey(runId), "1", "PX", STOP_FLAG_TTL_MS);
    await this.redis.publish(runControlChannel(runId), "stop");
  }

  async onStop(runId: string, handler: () => void): Promise<() => Promise<void>> {
    const channel = runControlChannel(runId);
    const listener = (incoming: string, message: string) => {
      if (incoming === channel && message === "stop") handler();
    };
    this.subscriber.on("message", listener);
    await this.subscriber.subscribe(channel);
    if (await this.redis.exists(stopFlagKey(runId))) handler();
    return async () => {
      this.subscriber.off("message", listener);
      await this.subscriber.unsubscribe(channel);
    };
  }
}

export class MemoryRunControl implements RunControl {
  private readonly stopped = new Set<string>();
  private readonly handlers = new Map<string, Set<() => void>>();

  async requestStop(runId: string): Promise<void> {
    this.stopped.add(runId);
    for (const handler of this.handlers.get(runId) ?? []) handler();
  }

  async onStop(runId: string, handler: () => void): Promise<() => Promise<void>> {
    const set = this.handlers.get(runId) ?? new Set();
    set.add(handler);
    this.handlers.set(runId, set);
    if (this.stopped.has(runId)) handler();
    return async () => void set.delete(handler);
  }
}
