import type { Answer } from "@crafter/shared/client";
import type { ToolCall } from "@/features/feed/tool-card";
import type { RunFeed } from "@/features/run/events-reducer";
import type { Run } from "@/lib/api/types";

export type TranscriptEntry =
  | { key: string; role: "user"; text: string }
  | { key: string; role: "assistant"; text: string; streaming?: boolean }
  | { key: string; role: "error"; text: string }
  | { key: string; role: "tool"; call: ToolCall };

function pastRun(run: Run): TranscriptEntry[] {
  const entries: TranscriptEntry[] = [{ key: `${run.id}:prompt`, role: "user", text: run.prompt }];
  if (run.summary) entries.push({ key: `${run.id}:summary`, role: "assistant", text: run.summary });
  if (run.error) entries.push({ key: `${run.id}:error`, role: "error", text: run.error });
  return entries;
}

function answersText(answers: Answer[]): string {
  return answers.map(({ question, answer }) => `${question}\n${answer}`).join("\n\n") || "Skipped the questions";
}

function liveRun(run: Run, feed: RunFeed): TranscriptEntry[] {
  const entries: TranscriptEntry[] = [{ key: `${run.id}:prompt`, role: "user", text: run.prompt }];
  const calls = new Map<string, ToolCall>();
  let designs: { id: string; title: string }[] = [];
  for (const { id, event } of feed.events) {
    if (event.task) continue;
    if (event.type === "tool_call") {
      const call: ToolCall = { callId: event.callId, name: event.name, input: event.input };
      calls.set(event.callId, call);
      entries.push({ key: `${run.id}:${id}`, role: "tool", call });
    }
    const call = event.type === "tool_result" ? calls.get(event.callId) : undefined;
    if (call && event.type === "tool_result") Object.assign(call, { ok: event.ok, output: event.output });
    if (event.type === "assistant_text" && event.text.trim()) entries.push({ key: `${run.id}:${id}`, role: "assistant", text: event.text });
    if (event.type === "clarification_needed" || event.type === "ui_preference_needed") {
      entries.push({ key: `${run.id}:${id}`, role: "assistant", text: event.questions.map(({ question }) => `- ${question}`).join("\n") });
    }
    if (event.type === "select_design") designs = event.variants;
    if (event.type === "run_resumed" && event.answers) entries.push({ key: `${run.id}:${id}`, role: "user", text: answersText(event.answers) });
    if (event.type === "run_resumed" && event.designId) {
      entries.push({ key: `${run.id}:${id}`, role: "user", text: `Use the design "${designs.find((design) => design.id === event.designId)?.title ?? "I picked"}"` });
    }
    if (event.type === "run_failed") entries.push({ key: `${run.id}:${id}`, role: "error", text: event.error });
  }
  if (feed.draft) entries.push({ key: `${run.id}:draft`, role: "assistant", text: feed.draft, streaming: true });
  return entries;
}

export function buildTranscript(runs: Run[], feed: RunFeed): TranscriptEntry[] {
  return [...runs]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .flatMap((run) => (run.id === feed.runId ? liveRun(run, feed) : pastRun(run)));
}
