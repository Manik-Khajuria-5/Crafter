import { parseLiveMessage, runEventsChannel, type LiveMessage } from "@crafter/shared";
import type { Redis } from "ioredis";

export type LiveListener = (message: LiveMessage) => void;
export type Unsubscribe = () => Promise<void>;

export interface EventBus {
  subscribe(runId: string, listener: LiveListener): Promise<Unsubscribe>;
}

class Listeners {
  private readonly byChannel = new Map<string, Set<LiveListener>>();

  add(channel: string, listener: LiveListener): boolean {
    const existing = this.byChannel.get(channel);
    if (existing) {
      existing.add(listener);
      return false;
    }
    this.byChannel.set(channel, new Set([listener]));
    return true;
  }

  remove(channel: string, listener: LiveListener): boolean {
    const set = this.byChannel.get(channel);
    if (!set?.delete(listener) || set.size > 0) return false;
    this.byChannel.delete(channel);
    return true;
  }

  emit(channel: string, message: LiveMessage): void {
    for (const listener of this.byChannel.get(channel) ?? []) listener(message);
  }
}

export class RedisEventBus implements EventBus {
  private readonly listeners = new Listeners();

  constructor(private readonly subscriber: Redis) {
    subscriber.on("message", (channel: string, raw: string) => {
      const message = parseLiveMessage(raw);
      if (message) this.listeners.emit(channel, message);
    });
  }

  async subscribe(runId: string, listener: LiveListener): Promise<Unsubscribe> {
    const channel = runEventsChannel(runId);
    if (this.listeners.add(channel, listener)) await this.subscriber.subscribe(channel);
    return async () => {
      if (this.listeners.remove(channel, listener)) await this.subscriber.unsubscribe(channel);
    };
  }
}

export class MemoryEventBus implements EventBus {
  private readonly listeners = new Listeners();

  async subscribe(runId: string, listener: LiveListener): Promise<Unsubscribe> {
    const channel = runEventsChannel(runId);
    this.listeners.add(channel, listener);
    return async () => void this.listeners.remove(channel, listener);
  }

  publish(message: LiveMessage): void {
    this.listeners.emit(runEventsChannel(message.runId), message);
  }
}
