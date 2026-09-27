import { Suspense, lazy, useMemo } from "react";
import { LoadingState } from "@/components/states";
import type { RunFeed } from "@/features/run/events-reducer";
import { planOf } from "./plan";

const PlanGraph = lazy(() => import("./plan-graph"));

export function PlanPanel({ feed }: { feed: RunFeed }) {
  const items = useMemo(() => planOf(feed), [feed]);
  return (
    <div className="min-h-0 flex-1" aria-label="Build plan" role="region">
      <Suspense fallback={<LoadingState label="Loading the plan…" />}>
        <PlanGraph items={items} />
      </Suspense>
    </div>
  );
}
