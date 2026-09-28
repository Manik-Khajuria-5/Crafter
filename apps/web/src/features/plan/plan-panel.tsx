import { Suspense, lazy, useCallback, useMemo, useState } from "react";
import { LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import type { RunFeed } from "@/features/run/events-reducer";
import { planOf } from "./plan";
import { TaskDrawer } from "./task-drawer";
import { helpersIn } from "./task-log";

const PlanGraph = lazy(() => import("./plan-graph"));

export function PlanPanel({ feed }: { feed: RunFeed }) {
  const items = useMemo(() => planOf(feed), [feed]);
  const [task, setTask] = useState<string | null>(null);
  const close = useCallback(() => setTask(null), []);
  const helpers = helpersIn(feed);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col" aria-label="Build plan" role="region">
      <div className="min-h-0 flex-1">
        <Suspense fallback={<LoadingState label="Loading the plan…" />}>
          <PlanGraph items={items} onSelect={setTask} />
        </Suspense>
      </div>
      {helpers.length > 0 ? (
        <div className="flex items-center gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground">
          Checks after merging:
          {helpers.map((helper) => (
            <Button key={helper.task} variant="outline" size="sm" onClick={() => setTask(helper.task)}>
              {helper.title}
            </Button>
          ))}
        </div>
      ) : null}
      {task ? <TaskDrawer key={task} feed={feed} items={items} task={task} onClose={close} /> : null}
    </div>
  );
}
