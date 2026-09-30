import type { Answer } from "@crafter/shared/client";
import type { RunFeed } from "@/features/run/events-reducer";
import type { Run } from "@/lib/api/types";
import { ActivityReader, type ActivityEntry } from "./activity";

export type TranscriptEntry =
  | { key: string; role: "user"; text: string }
  | ActivityEntry;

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
  const activity = new ActivityReader();
  let designs: { id: string; title: string }[] = [];
  for (const envelope of feed.events) {
    const { id, event } = envelope;
    if (event.task) continue;
    entries.push(...activity.read(envelope));
    if (event.type === "clarification_needed" || event.type === "ui_preference_needed") {
      entries.push({ key: `${run.id}:${id}`, role: "assistant", text: event.questions.map(({ question }) => `- ${question}`).join("\n") });
    }
    if (event.type === "todo_planned") {
      const parts = event.todos.map(({ title }) => `- ${title}`).join("\n");
      entries.push({ key: `${run.id}:${id}`, role: "assistant", text: `Here is the plan. Open the Plan tab to follow each part.\n\n${parts}` });
    }
    if (event.type === "select_design") designs = event.variants;
    if (event.type === "run_resumed" && event.answers) entries.push({ key: `${run.id}:${id}`, role: "user", text: answersText(event.answers) });
    if (event.type === "run_resumed" && event.designId) {
      entries.push({ key: `${run.id}:${id}`, role: "user", text: `Use the design "${designs.find((design) => design.id === event.designId)?.title ?? "I picked"}"` });
    }
  }
  if (feed.draft) entries.push({ key: `${run.id}:draft`, role: "assistant", text: feed.draft, streaming: true });
  return entries;
}

export function buildTranscript(runs: Run[], feed: RunFeed): TranscriptEntry[] {
  return [...runs]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .flatMap((run) => (run.id === feed.runId ? liveRun(run, feed) : pastRun(run)));
}
