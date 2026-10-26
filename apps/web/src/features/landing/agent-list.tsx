import type { TodoStatus } from "@crafter/shared/client";
import { planOf } from "@/features/plan";
import { ROLE_LABELS } from "@/features/plan/plan";
import type { RunFeed } from "@/features/run/events-reducer";
import { cn } from "@/lib/cn";

const DOTS: Record<TodoStatus, string> = {
  PENDING: "bg-muted-foreground/40 ring-muted",
  RUNNING: "bg-amber-500 ring-amber-500/20 motion-safe:animate-pulse",
  DONE: "bg-emerald-500 ring-emerald-500/20",
  FAILED: "bg-destructive ring-destructive/20",
  SKIPPED: "bg-muted-foreground ring-muted",
};

type Row = { key: string; agent: string; status: TodoStatus; work: string };

export function rowsOf(feed: RunFeed): Row[] {
  const items = planOf(feed);
  const finished = feed.status === "COMPLETED";
  const built = items.length > 0 && items.every(({ status }) => status === "DONE");
  return [
    { key: "planner", agent: "Planner", status: items.length > 0 ? "DONE" : "RUNNING", work: items.length > 0 ? `Split the app into ${items.length} tasks` : "Reading your request…" },
    ...items.map(({ key, role, title, status }) => ({ key, agent: ROLE_LABELS[role], status, work: status === "RUNNING" ? `Building the ${title.toLowerCase()}…` : title })),
    { key: "tester", agent: ROLE_LABELS.tester, status: finished ? "DONE" : built ? "RUNNING" : "PENDING", work: finished ? "Checked the app against the request" : "Checks the finished app" },
  ];
}

export function AgentList({ feed }: { feed: RunFeed }) {
  return (
    <ol className="flex flex-col">
      {rowsOf(feed).map(({ key, agent, status, work }) => (
        <li key={key} data-status={status} className="group relative flex gap-3.5 pb-4 last:pb-0">
          <span aria-hidden className="absolute top-4 bottom-0 left-[5px] w-px bg-border group-last:hidden" />
          <span aria-hidden className={cn("relative mt-1.5 ml-0.5 size-2 shrink-0 rounded-full ring-3", DOTS[status])} />
          <span className="flex min-w-0 flex-col">
            <span className="text-sm font-medium">{agent}</span>
            <span className="text-xs text-muted-foreground">{work}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
