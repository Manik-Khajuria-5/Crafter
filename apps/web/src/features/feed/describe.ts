import type { AgentEvent, RunStatus } from "@crafter/shared/client";
import { activeAgents, type ActiveAgent } from "@/features/plan/pipeline";
import { ROLE_LABELS } from "@/features/plan/plan";
import type { RunFeed } from "@/features/run/events-reducer";
import { changedApp } from "@/features/run/phase";

type Wording = { verbs: [string, string]; target?: string };

const TOOLS: Record<string, Wording> = {
  read_file: { verbs: ["Reading", "Read"], target: "path" },
  list_files: { verbs: ["Listing", "Listed"], target: "path" },
  write_file: { verbs: ["Writing", "Wrote"], target: "path" },
  edit_file: { verbs: ["Editing", "Edited"], target: "path" },
  run_command: { verbs: ["Running", "Ran"], target: "command" },
  read_skill: { verbs: ["Reading the guide on", "Read the guide on"], target: "name" },
  fetch_docs: { verbs: ["Looking up", "Looked up"], target: "url" },
  save_note: { verbs: ["Leaving a note for the team", "Left a note for the team"] },
  report_verdict: { verbs: ["Writing the review", "Wrote the review"] },
};

const COMMANDS: { match: RegExp; words: (rest: string) => [string, string] }[] = [
  { match: /^npx tsc\b/, words: () => ["Checking types", "Checked types"] },
  { match: /^npm (?:install|i|add)\s+([^&|;]+)$/, words: (rest) => [`Installing ${rest}`, `Installed ${rest}`] },
  { match: /^npm (?:install|ci)$/, words: () => ["Installing packages", "Installed packages"] },
  { match: /^npm run build$/, words: () => ["Building the app", "Built the app"] },
];

const field = (input: unknown, key: string): string | undefined => {
  const value = (input as Record<string, unknown> | null)?.[key];
  return typeof value === "string" ? value : undefined;
};

function describeCommand(command: string): [string, string] | undefined {
  for (const { match, words } of COMMANDS) {
    const found = match.exec(command.trim());
    if (found) return words((found[1] ?? "").trim());
  }
  return undefined;
}

export function describeTool(name: string, input: unknown, done: boolean): string {
  const common = name === "run_command" ? describeCommand(field(input, "command") ?? "") : undefined;
  const { verbs, target }: Wording = common ? { verbs: common } : (TOOLS[name] ?? { verbs: [`Using ${name}`, `Used ${name}`] });
  return [done ? verbs[1] : verbs[0], target ? field(input, target) : undefined].filter(Boolean).join(" ");
}

export function describeTeam(agents: ActiveAgent[]): string | null {
  if (agents.length === 0) return null;
  const [first] = agents;
  if (agents.length === 1) return `${ROLE_LABELS[first!.role]} is working on “${first!.title}”…`;
  return `${agents.length} agents are working: ${agents.map(({ title }) => title).join(", ")}…`;
}

const WAITING: Partial<Record<RunStatus, string>> = {
  CLARIFICATION_NEEDED: "Waiting for your answers",
  AWAITING_UI_PREFERENCE: "Waiting for your style choices",
  AWAITING_DESIGN_SELECTION: "Waiting for you to pick a design",
};

function describeMoment(event: AgentEvent | undefined): string | null {
  switch (event?.type) {
    case "run_queued":
      return "Waiting for a worker…";
    case "build_error":
      return "Fixing build errors…";
    case "round_completed":
      return `Finished round ${event.round + 1}`;
    case "todo_planned":
      return `Planned ${event.todos.length} steps`;
    case "agent_finished":
    case "todo_updated":
      return "Putting the pieces together…";
    case "preview_ready":
      return "The preview is live, getting to work…";
    default:
      return null;
  }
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
  if (feed.status === "COMPLETED") return changedApp(feed) ? "Your app is ready" : "Done";
  if (feed.status === "STOPPED") return "Stopped";
  if (feed.status === "FAILED") return "The build failed";
  if (feed.status !== "IN_PROGRESS") return WAITING[feed.status] ?? "Waiting for you";
  if (feed.connection === "reconnecting") return "Reconnecting…";
  const team = describeTeam(activeAgents(feed));
  if (team) return team;
  const call = lastToolCall(events);
  if (call) return `${describeTool(call.name, call.input, false)}…`;
  const moment = describeMoment(events.findLast(({ type }) => type !== "usage"));
  if (moment) return moment;
  if (feed.draft) return "Writing a reply…";
  return feed.runId ? "Thinking…" : null;
}
