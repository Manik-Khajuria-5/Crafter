import type { RunFeed } from "@/features/run/events-reducer";
import { cn } from "@/lib/cn";
import { activeAgents, pipelineOf, type StepState } from "./pipeline";
import { ROLE_LABELS } from "./plan";

const STEP_STYLES: Record<StepState, string> = {
  done: "text-foreground",
  active: "font-medium text-blue-600 dark:text-blue-400",
  todo: "text-muted-foreground",
  stopped: "font-medium text-destructive",
};

const MARKS: Record<StepState, string> = { done: "✓", active: "●", todo: "○", stopped: "✕" };

export function PipelineStrip({ feed }: { feed: RunFeed }) {
  const steps = pipelineOf(feed);
  if (steps.length === 0) return null;
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-3 py-2 text-xs">
      <ol aria-label="Build progress" className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {steps.map(({ id, label, state }) => (
          <li key={id} aria-current={state === "active" ? "step" : undefined} className={cn("flex items-center gap-1", STEP_STYLES[state])}>
            <span aria-hidden>{MARKS[state]}</span>
            {label}
          </li>
        ))}
      </ol>
      <ul aria-label="Agents at work" className="flex flex-wrap gap-1.5">
        {activeAgents(feed).map(({ task, role, title }) => (
          <li key={task} className="max-w-56 truncate rounded-full bg-blue-500/10 px-2 py-0.5 text-blue-700 dark:text-blue-300">
            {ROLE_LABELS[role]}: {title}
          </li>
        ))}
      </ul>
    </div>
  );
}
