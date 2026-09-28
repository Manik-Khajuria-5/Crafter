import { envelope, type AgentEvent } from "@crafter/shared/client";
import { expect, test } from "bun:test";
import { initialFeed } from "@/features/run/events-reducer";
import { headingFor, helpersIn, taskLog } from "./task-log";

const events: AgentEvent[] = [
  { type: "tool_call", callId: "c1", name: "write_file", input: { path: "a.ts" }, task: "store" },
  { type: "tool_call", callId: "c1", name: "write_file", input: { path: "b.ts" }, task: "list" },
  { type: "tool_result", callId: "c1", name: "write_file", ok: true, output: "wrote b", task: "list" },
  { type: "assistant_text", text: "Store is ready.", task: "store" },
  { type: "build_error", message: "TS1", file: "a.ts", task: "store" },
  { type: "assistant_text", text: "Fixed.", task: "@fix" },
];
const feed = { ...initialFeed("r1"), events: events.map((event, index) => envelope(index + 1, "r1", event)) };

test("a log holds only its own todo, even when call ids repeat", () => {
  expect(taskLog(feed, "store")).toEqual([
    { key: "r1:1", role: "tool", call: { callId: "c1", name: "write_file", input: { path: "a.ts" } } },
    { key: "r1:4", role: "assistant", text: "Store is ready." },
    { key: "r1:5", role: "error", text: "a.ts: TS1" },
  ]);
  expect(taskLog(feed, "list")[0]).toMatchObject({ call: { ok: true, output: "wrote b" } });
});

test("helpers appear once they have done something", () => {
  expect(helpersIn(feed).map(({ title }) => title)).toEqual(["Debugger"]);
  expect(headingFor("@fix", []).title).toBe("Debugger");
});
