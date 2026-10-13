import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { statusLine } from "@/features/feed/describe";
import { PipelineStrip, planOf } from "@/features/plan";
import { ROLE_LABELS, STATUS_LABELS } from "@/features/plan/plan";
import { cn } from "@/lib/cn";
import { HabitApp } from "./habit-app";
import { DEMO_FRAMES, DEMO_PROMPT } from "./script";

const LAST = DEMO_FRAMES.length - 1;
const prefersStill = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

export function LiveDemo({ beatMs = 1_600 }: { beatMs?: number }) {
  const [beat, setBeat] = useState(() => (prefersStill() ? LAST : 0));

  useEffect(() => {
    if (beat >= LAST) return;
    const timer = setTimeout(() => setBeat(beat + 1), beatMs);
    return () => clearTimeout(timer);
  }, [beat, beatMs]);

  const feed = DEMO_FRAMES[beat]!;
  const items = planOf(feed);
  const isDone = (key: string) => items.some((item) => item.key === key && item.status === "DONE");

  return (
    <figure aria-label="Sample build" className="flex w-full flex-col gap-2 text-left">
      <div className="overflow-hidden rounded-lg border border-border">
        <div className="min-h-9">
          <PipelineStrip feed={feed} />
        </div>
        <div className="grid sm:grid-cols-2">
          <div className="flex min-h-72 flex-col gap-3 border-b border-border p-4 text-sm sm:border-r sm:border-b-0">
            <p className="self-end rounded-lg bg-muted px-3 py-2">{DEMO_PROMPT}</p>
            <ul className="flex flex-col gap-2">
              {items.map(({ key, title, role, status }) => (
                <li key={key} className={cn("flex justify-between gap-2", status === "PENDING" && "text-muted-foreground")}>
                  <span>{title}</span>
                  <span className="text-xs text-muted-foreground">
                    {ROLE_LABELS[role]}, {STATUS_LABELS[status].toLowerCase()}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-auto text-muted-foreground">{statusLine(feed)}</p>
          </div>
          <HabitApp styled={isDone("theme")} list={isDone("list")} streaks={isDone("streaks")} />
        </div>
      </div>
      <figcaption className="flex min-h-8 items-center justify-between text-xs text-muted-foreground">
        A shortened replay of a sample build. The finished app works, so try it.
        {beat === LAST ? (
          <Button variant="ghost" size="sm" onClick={() => setBeat(0)}>
            Replay
          </Button>
        ) : null}
      </figcaption>
    </figure>
  );
}
