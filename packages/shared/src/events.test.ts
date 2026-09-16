import { describe, expect, test } from "bun:test";
import { agentEventSchema, envelope, parseEnvelope } from "./events";

describe("agent events", () => {
  test("round-trips an envelope through JSON", () => {
    const sent = envelope(7, "run-1", { type: "tool_call", callId: "c1", name: "write_file", input: { path: "a" } });
    expect(parseEnvelope(JSON.parse(JSON.stringify(sent)))).toEqual(sent);
  });

  test("rejects unknown event types and bad payloads", () => {
    expect(agentEventSchema.safeParse({ type: "nope" }).success).toBe(false);
    expect(agentEventSchema.safeParse({ type: "clarification_needed", questions: [] }).success).toBe(false);
    expect(agentEventSchema.safeParse({ type: "preview_ready", url: "not a url" }).success).toBe(false);
  });
});

test("events keep the todo they belong to", () => {
  const event = { type: "todo_updated", key: "store", status: "DONE", summary: "ok", task: "store" };
  expect(agentEventSchema.parse(event)).toEqual(event as never);
});
