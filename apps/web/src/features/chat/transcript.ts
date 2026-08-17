import type { RunFeed } from "@/features/run/events-reducer";
import type { Run } from "@/lib/api/types";

export type TranscriptEntry =
  | { key: string; role: "user"; text: string }
  | { key: string; role: "assistant"; text: string; streaming?: boolean }
  | { key: string; role: "error"; text: string };

function pastRun(run: Run): TranscriptEntry[] {
  const entries: TranscriptEntry[] = [{ key: `${run.id}:prompt`, role: "user", text: run.prompt }];
  if (run.summary) entries.push({ key: `${run.id}:summary`, role: "assistant", text: run.summary });
  if (run.error) entries.push({ key: `${run.id}:error`, role: "error", text: run.error });
  return entries;
}

function liveRun(run: Run, feed: RunFeed): TranscriptEntry[] {
  const entries: TranscriptEntry[] = [{ key: `${run.id}:prompt`, role: "user", text: run.prompt }];
  for (const { id, event } of feed.events) {
    if (event.type === "assistant_text" && event.text.trim()) entries.push({ key: `${run.id}:${id}`, role: "assistant", text: event.text });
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
