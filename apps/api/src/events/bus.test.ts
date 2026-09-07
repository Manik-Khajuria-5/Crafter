import { expect, test } from "bun:test";
import { EventEmitter } from "node:events";
import { envelope, runEventsChannel, type LiveMessage } from "@crafter/shared";
import type { Redis } from "ioredis";
import { RedisEventBus } from "./bus";

class FakeSubscriber extends EventEmitter {
  readonly calls: string[] = [];
  async subscribe(channel: string) {
    this.calls.push(`sub ${channel}`);
  }
  async unsubscribe(channel: string) {
    this.calls.push(`unsub ${channel}`);
  }
}

test("RedisEventBus shares one redis subscription per run and drops bad payloads", async () => {
  const subscriber = new FakeSubscriber();
  const sent: string[] = [];
  const publisher = { publish: async (channel: string) => sent.push(channel) };
  const bus = new RedisEventBus(subscriber as unknown as Redis, publisher as unknown as Redis);
  const first: LiveMessage[] = [];
  const second: LiveMessage[] = [];
  const stopFirst = await bus.subscribe("r1", (message) => first.push(message));
  const stopSecond = await bus.subscribe("r1", (message) => second.push(message));
  const message = envelope(1, "r1", { type: "run_started", prompt: "go" });

  subscriber.emit("message", runEventsChannel("r1"), JSON.stringify(message));
  subscriber.emit("message", runEventsChannel("r1"), "not json");
  subscriber.emit("message", runEventsChannel("r2"), JSON.stringify(message));
  expect(first).toEqual([message]);
  expect(second).toEqual([message]);

  await bus.publish(message);
  expect(sent).toEqual([runEventsChannel("r1")]);

  await stopFirst();
  await stopFirst();
  expect(subscriber.calls).toEqual([`sub ${runEventsChannel("r1")}`]);
  await stopSecond();
  expect(subscriber.calls).toEqual([`sub ${runEventsChannel("r1")}`, `unsub ${runEventsChannel("r1")}`]);
});
