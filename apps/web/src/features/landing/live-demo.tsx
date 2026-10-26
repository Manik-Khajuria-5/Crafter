import { MessageCircle, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { planOf } from "@/features/plan";
import { AgentList } from "./agent-list";
import { DashboardApp } from "./dashboard-app";
import { DEMO_FRAMES, DEMO_PROMPT } from "./script";

const LAST = DEMO_FRAMES.length - 1;
const prefersStill = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

export function LiveDemo({ beatMs = 1_600 }: { beatMs?: number }) {
  const [beat, setBeat] = useState(() => (prefersStill() ? LAST : 0));
  const [dark, setDark] = useState(false);

  useEffect(() => {
    if (beat >= LAST) return;
    const timer = setTimeout(() => setBeat(beat + 1), beatMs);
    return () => clearTimeout(timer);
  }, [beat, beatMs]);

  const feed = DEMO_FRAMES[beat]!;
  const items = planOf(feed);
  const isDone = (key: string) => items.some((item) => item.key === key && item.status === "DONE");
  const replay = () => {
    setDark(false);
    setBeat(0);
  };

  return (
    <figure id="showcase" aria-label="Sample build" className="flex w-full flex-col gap-2 text-left">
      <div className="grid overflow-hidden rounded-2xl border border-border bg-card shadow-float md:grid-cols-[2fr_3fr]">
        <section className="flex flex-col border-border max-md:border-b md:border-r">
          <h2 className="border-b border-border px-4 py-2.5 text-sm font-medium">AI agents</h2>
          <div className="flex min-h-80 flex-col gap-5 p-4">
            <p className="self-start rounded-2xl rounded-bl-md bg-muted px-3.5 py-2 text-sm">{DEMO_PROMPT}</p>
            <AgentList feed={feed} />
          </div>
        </section>
        <section className="flex min-w-0 flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5 text-sm">
            <h2 className="font-medium">Live app preview</h2>
            <span className="text-xs text-muted-foreground">Sample data</span>
          </div>
          <div className="relative flex-1 bg-muted/60 p-3 pb-16">
            <DashboardApp styled={isDone("theme")} chart={isDone("chart")} orders={isDone("orders")} dark={dark} />
            {beat === LAST ? (
              <Button variant="outline" size="sm" className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full shadow-float" onClick={() => setDark((on) => !on)}>
                <MessageCircle aria-hidden className="text-chart" />
                {dark ? "Ask: make it light" : "Ask: make it dark"}
              </Button>
            ) : null}
          </div>
        </section>
      </div>
      <figcaption className="flex min-h-8 items-center justify-between gap-4 px-1 text-xs text-muted-foreground">
        A shortened replay of a sample build. Click the numbers to try the app.
        {beat === LAST ? (
          <Button variant="ghost" size="sm" onClick={replay}>
            <RotateCcw aria-hidden />
            Replay
          </Button>
        ) : null}
      </figcaption>
    </figure>
  );
}
