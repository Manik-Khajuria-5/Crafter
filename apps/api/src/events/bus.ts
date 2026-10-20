import { parseLiveMessage, runEventsChannel, type LiveMessage } from "@crafter/shared";
import type { Redis } from "ioredis";

export type LiveListener = (message: LiveMessage) => void;
export type Resync = () => void;
export type Unsubscribe = () => Promise<void>;

export interface EventBus {
  subscribe(runId: string, listener: LiveListener, resync?: Resync): Promise<Unsubscribe>;
  publish(message: LiveMessage): Promise<void>;
}

class Listeners {
  private readonly byChannel = new Map<string, Set<LiveListener>>();

  get size(): number {
    return [...this.byChannel.values()].reduce((total, set) => total + set.size, 0);
  }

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
  private readonly joining = new Map<string, Promise<unknown>>();
  private readonly resyncs = new Set<Resync>();

  constructor(
    private readonly subscriber: Redis,
    private readonly publisher: Redis,
  ) {
    subscriber.on("message", (channel: string, raw: string) => {
      const message = parseLiveMessage(raw);
      if (message) this.listeners.emit(channel, message);
    });
    subscriber.on("ready", () => void this.resyncAll());
  }

  get listenerCount(): number {
    return this.listeners.size;
  }

  private async resyncAll(): Promise<void> {
    if (this.resyncs.size === 0) return;
    await this.subscriber.ping().catch(() => undefined);
    for (const resync of this.resyncs) resync();
  }

  async subscribe(runId: string, listener: LiveListener, resync?: Resync): Promise<Unsubscribe> {
    const channel = runEventsChannel(runId);
    if (this.listeners.add(channel, listener)) this.joining.set(channel, this.subscriber.subscribe(channel));
    await this.joining.get(channel);
    if (resync) this.resyncs.add(resync);
    return async () => {
      if (resync) this.resyncs.delete(resync);
      if (this.listeners.remove(channel, listener)) await this.subscriber.unsubscribe(channel);
    };
  }

  async publish(message: LiveMessage): Promise<void> {
    await this.publisher.publish(runEventsChannel(message.runId), JSON.stringify(message));
  }
}

export class MemoryEventBus implements EventBus {
  private readonly listeners = new Listeners();

  async subscribe(runId: string, listener: LiveListener): Promise<Unsubscribe> {
    const channel = runEventsChannel(runId);
    this.listeners.add(channel, listener);
    return async () => void this.listeners.remove(channel, listener);
  }

  async publish(message: LiveMessage): Promise<void> {
    this.listeners.emit(runEventsChannel(message.runId), message);
  }
}
