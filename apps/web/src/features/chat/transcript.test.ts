import { envelope } from "@crafter/shared/client";
import { expect, test } from "bun:test";
import { initialFeed } from "@/features/run/events-reducer";
import type { Run } from "@/lib/api/types";
import { buildTranscript } from "./transcript";

const run = (id: string, createdAt: string, extra: Partial<Run> = {}): Run => ({
  id,
  projectId: "p1",
  status: "COMPLETED",
  prompt: `prompt ${id}`,
  summary: null,
  error: null,
  rounds: 0,
  finishedAt: null,
  createdAt,
  updatedAt: createdAt,
  ...extra,
});

test("orders runs oldest first and streams the live one", () => {
  const older = run("r1", "2026-08-17T10:00:00Z", { summary: "Built the todo list" });
  const failed = run("r2", "2026-08-17T10:05:00Z", { status: "FAILED", error: "sandbox died" });
  const live = run("r3", "2026-08-17T10:10:00Z", { status: "IN_PROGRESS" });
  const feed = {
    ...initialFeed("r3"),
    events: [
      envelope(1, "r3", { type: "assistant_text", text: "Adding dark mode" }),
      envelope(2, "r3", { type: "tool_call", callId: "c1", name: "write_file", input: {} }),
      envelope(3, "r3", { type: "tool_result", callId: "c1", name: "write_file", ok: true, output: "wrote" }),
      envelope(4, "r3", { type: "assistant_text", text: "  " }),
    ],
    draft: "Almost",
  };
  const transcript = buildTranscript([live, failed, older], feed);
  expect(transcript.map((entry) => [entry.role, entry.role === "tool" ? entry.call.output : entry.text])).toEqual([
    ["user", "prompt r1"],
    ["assistant", "Built the todo list"],
    ["user", "prompt r2"],
    ["error", "sandbox died"],
    ["user", "prompt r3"],
    ["assistant", "Adding dark mode"],
    ["tool", "wrote"],
    ["assistant", "Almost"],
  ]);
  expect(transcript.at(-1)).toMatchObject({ streaming: true });
});
