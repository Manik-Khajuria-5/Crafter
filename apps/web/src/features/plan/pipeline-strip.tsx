import { Circle, CircleCheck, CircleDot, CircleX, type LucideIcon } from "lucide-react";
import type { RunFeed } from "@/features/run/events-reducer";
import { cn } from "@/lib/cn";
import { activeAgents, pipelineOf, type StepState } from "./pipeline";
import { ROLE_LABELS } from "./plan";

const STEP_STYLES: Record<StepState, string> = {
  done: "text-foreground",
  active: "font-medium text-brand",
  todo: "text-muted-foreground",
  stopped: "font-medium text-destructive",
};

const MARKS: Record<StepState, LucideIcon> = { done: CircleCheck, active: CircleDot, todo: Circle, stopped: CircleX };

export function PipelineStrip({ feed }: { feed: RunFeed }) {
  const steps = pipelineOf(feed);
  if (steps.length === 0) return null;
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-2.5 text-xs">
      <ol aria-label="Build progress" className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {steps.map(({ id, label, state }) => {
          const Mark = MARKS[state];
          return (
            <li key={id} aria-current={state === "active" ? "step" : undefined} className={cn("flex items-center gap-1.5", STEP_STYLES[state])}>
              <Mark aria-hidden className={cn("size-4", state === "done" && "text-emerald-600 dark:text-emerald-400")} />
              {label}
            </li>
          );
        })}
      </ol>
      <ul aria-label="Agents at work" className="flex flex-wrap gap-1.5">
        {activeAgents(feed).map(({ task, role, title }) => (
          <li key={task} className="max-w-56 truncate rounded-full bg-brand/10 px-2.5 py-0.5 text-brand">
            {ROLE_LABELS[role]}: {title}
          </li>
        ))}
      </ul>
    </div>
  );
}
