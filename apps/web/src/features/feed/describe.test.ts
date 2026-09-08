import { envelope, type AgentEvent } from "@crafter/shared/client";
import { describe, expect, test } from "bun:test";
import { initialFeed, type RunFeed } from "@/features/run/events-reducer";
import { describeTool, statusLine } from "./describe";

const feedOf = (events: AgentEvent[], extra: Partial<RunFeed> = {}): RunFeed => ({
  ...initialFeed("r1"),
  events: events.map((event, index) => envelope(index + 1, "r1", event)),
  ...extra,
});

describe("describeTool", () => {
  test("names the action and its target", () => {
    expect(describeTool("write_file", { path: "src/App.tsx", content: "" }, false)).toBe("Writing src/App.tsx");
    expect(describeTool("run_command", { command: "npm run build" }, true)).toBe("Ran npm run build");
    expect(describeTool("search_web", { query: "x" }, false)).toBe("Using search_web");
    expect(describeTool("read_file", null, true)).toBe("Read");
  });
});

describe("statusLine", () => {
  test("shows the tool still running", () => {
    expect(statusLine(feedOf([{ type: "tool_call", callId: "1", name: "edit_file", input: { path: "a.ts" } }]))).toBe("Editing a.ts…");
  });

  test("moves on once the tool returns", () => {
    const events: AgentEvent[] = [
      { type: "tool_call", callId: "1", name: "edit_file", input: { path: "a.ts" } },
      { type: "tool_result", callId: "1", name: "edit_file", ok: true, output: "" },
      { type: "round_completed", round: 0 },
    ];
    expect(statusLine(feedOf(events))).toBe("Finished round 1");
  });

  test("reflects run state and connection", () => {
    expect(statusLine(feedOf([{ type: "round_completed", round: 0 }], { status: "COMPLETED" }))).toBe("Your app is ready");
    expect(statusLine(feedOf([], { status: "COMPLETED" }))).toBe("Done");
    expect(statusLine(feedOf([], { status: "CLARIFICATION_NEEDED" }))).toBe("Waiting for you");
    expect(statusLine(feedOf([], { connection: "reconnecting" }))).toBe("Reconnecting…");
    expect(statusLine(feedOf([{ type: "build_error", message: "boom" }]))).toBe("Fixing build errors…");
    expect(statusLine(feedOf([]))).toBe("Thinking…");
    expect(statusLine(initialFeed())).toBeNull();
  });
});
