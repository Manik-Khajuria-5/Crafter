import { isEphemeral, isTerminal, statusForEvent, type AgentEvent, type LiveMessage } from "@crafter/shared";
import type { EventBus } from "./bus";
import type { EventRepository } from "./repository";

export type SseOptions = {
  runId: string;
  lastEventId: number;
  runFinished: boolean;
  bus: EventBus;
  events: EventRepository;
  heartbeatMs?: number;
};

export const SSE_HEADERS = {
  "content-type": "text/event-stream; charset=utf-8",
  "cache-control": "no-cache, no-transform",
  connection: "keep-alive",
  "x-accel-buffering": "no",
};

const endsRun = (event: AgentEvent) => {
  const status = statusForEvent(event);
  return status !== undefined && isTerminal(status);
};

function closeQuietly(controller: ReadableStreamDefaultController<Uint8Array>): boolean {
  try {
    controller.close();
    return true;
  } catch {
    return false;
  }
}

const encoder = new TextEncoder();
const encoded = new WeakMap<LiveMessage, Uint8Array>();

function encodeOnce(message: LiveMessage): Uint8Array {
  const known = encoded.get(message);
  if (known) return known;
  const bytes = encoder.encode(formatSse(message));
  encoded.set(message, bytes);
  return bytes;
}

export function formatSse(message: LiveMessage): string {
  const data = `data: ${JSON.stringify(message)}\n\n`;
  return isEphemeral(message) ? data : `id: ${message.id}\n${data}`;
}

export function parseLastEventId(header: string | null | undefined, query: string | undefined): number {
  const value = Number(header ?? query ?? 0);
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

export function runEventStream(options: SseOptions): ReadableStream<Uint8Array> {
  let unsubscribe: (() => Promise<void>) | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let closed = false;

  const stop = async () => {
    closed = true;
    clearInterval(heartbeat);
    await unsubscribe?.();
  };

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let lastSent = options.lastEventId;
      let live = false;
      const buffered: LiveMessage[] = [];
      const finish = async () => {
        if (closed) return;
        closed = true;
        closeQuietly(controller);
        await stop();
      };
      const deliver = (message: LiveMessage) => {
        if (closed) return;
        if (!isEphemeral(message)) {
          if (message.id <= lastSent) return;
          lastSent = message.id;
        }
        controller.enqueue(encodeOnce(message));
        if (endsRun(message.event)) void finish();
      };

      const catchUp = async () => {
        live = false;
        for (const envelope of await options.events.after(options.runId, lastSent)) deliver(envelope);
        for (const message of buffered.splice(0)) deliver(message);
        live = true;
      };
      const resync = () => {
        if (live && !closed) void catchUp().catch(finish);
      };
      const receive = (message: LiveMessage) => {
        const missed = !isEphemeral(message) && message.id > lastSent + 1;
        if (live && !missed) return deliver(message);
        buffered.push(message);
        resync();
      };

      unsubscribe = await options.bus.subscribe(options.runId, receive, resync);
      await catchUp();
      if (options.runFinished) return finish();
      heartbeat = setInterval(() => {
        if (!closed) controller.enqueue(encoder.encode(": keepalive\n\n"));
      }, options.heartbeatMs ?? 15_000);
    },
    cancel: stop,
  });
}
