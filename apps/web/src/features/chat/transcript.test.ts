import { envelope, type AgentEvent } from "@crafter/shared/client";
import { expect, test } from "bun:test";
import { initialFeed } from "@/features/run/events-reducer";
import type { Run } from "@/lib/api/types";
import { playEvents } from "@/testing/feed";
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

test("shows the questions asked and the answers given", () => {
  const live = run("r1", "2026-08-17T10:00:00Z");
  const asked = envelope(1, "r1", { type: "clarification_needed", questions: [{ id: "q1", question: "Who is it for?" }] });
  const answers = [{ questionId: "q1", question: "Who is it for?", answer: "Teams" }];
  const texts = (resumed: typeof answers) => {
    const events = [asked, envelope(2, "r1", { type: "run_resumed", answers: resumed }), envelope(3, "r1", { type: "run_resumed" })];
    return buildTranscript([live], { ...initialFeed("r1"), events }).map((entry) => ("text" in entry ? `${entry.role}: ${entry.text}` : entry.role));
  };
  expect(texts(answers)).toEqual(["user: prompt r1", "assistant: - Who is it for?", "user: Who is it for?\nTeams"]);
  expect(texts([]).at(-1)).toBe("user: Skipped the questions");
});

test("a team run shows its plan and choices, not the work of every agent", () => {
  const events: AgentEvent[] = [
    { type: "select_design", variants: [{ id: "d1", title: "Calm", previewUrl: "/x" }] },
    { type: "run_resumed", designId: "d1" },
    { type: "todo_planned", todos: [{ key: "store", title: "Contact store", detail: "", role: "coder", dependsOn: [], files: [] }] },
    { type: "assistant_text", text: "Working on the store.", task: "store" },
    { type: "tool_call", callId: "c1", name: "write_file", input: {}, task: "store" },
  ];
  const texts = buildTranscript([run("r1", "2026-08-17T10:00:00Z")], playEvents(events)).map((entry) => ("text" in entry ? entry.text : entry.role));
  expect(texts).toEqual(["prompt r1", 'Use the design "Calm"', expect.stringContaining("- Contact store")]);
});
