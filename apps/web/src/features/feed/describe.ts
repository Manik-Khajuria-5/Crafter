import type { AgentEvent } from "@crafter/shared/client";
import type { RunFeed } from "@/features/run/events-reducer";
import { changedApp } from "@/features/run/phase";

const VERBS: Record<string, [string, string]> = {
  read_file: ["Reading", "Read"],
  list_files: ["Listing", "Listed"],
  write_file: ["Writing", "Wrote"],
  edit_file: ["Editing", "Edited"],
  run_command: ["Running", "Ran"],
};

const field = (input: unknown, key: string): string | undefined => {
  const value = (input as Record<string, unknown> | null)?.[key];
  return typeof value === "string" ? value : undefined;
};

export function toolTarget(name: string, input: unknown): string {
  if (name === "run_command") return field(input, "command") ?? "";
  return field(input, "path") ?? "";
}

export function describeTool(name: string, input: unknown, done: boolean): string {
  const [active, finished] = VERBS[name] ?? [`Using ${name}`, `Used ${name}`];
  const target = toolTarget(name, input);
  return [done ? finished : active, target].filter(Boolean).join(" ");
}

function lastToolCall(events: AgentEvent[]): Extract<AgentEvent, { type: "tool_call" }> | undefined {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index]!;
    if (event.type === "tool_result") return undefined;
    if (event.type === "tool_call") return event;
  }
  return undefined;
}

export function statusLine(feed: RunFeed): string | null {
  const events = feed.events.map((item) => item.event);
  const last = events.at(-1);
  if (feed.status === "COMPLETED") return changedApp(feed) ? "Your app is ready" : "Done";
  if (feed.status === "STOPPED") return "Stopped";
  if (feed.status === "FAILED") return "The build failed";
  if (feed.status !== "IN_PROGRESS") return "Waiting for you";
  if (feed.connection === "reconnecting") return "Reconnecting…";
  const call = lastToolCall(events);
  if (call) return `${describeTool(call.name, call.input, false)}…`;
  if (last?.type === "build_error") return "Fixing build errors…";
  if (last?.type === "round_completed") return `Finished round ${last.round + 1}`;
  if (feed.draft) return "Writing a reply…";
  return feed.runId ? "Thinking…" : null;
}
