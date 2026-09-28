import type { TodoStatus } from "@crafter/shared/client";
import { cn } from "@/lib/cn";
import { ROLE_LABELS, STATUS_LABELS, type PlanItem } from "./plan";

const DOTS: Record<TodoStatus, string> = {
  PENDING: "bg-muted-foreground/40",
  RUNNING: "bg-blue-500 animate-pulse motion-reduce:animate-none",
  DONE: "bg-emerald-500",
  FAILED: "bg-destructive",
  SKIPPED: "bg-amber-500",
};

const BORDERS: Partial<Record<TodoStatus, string>> = { RUNNING: "border-blue-500", FAILED: "border-destructive" };

export function TodoNode({ item, onOpen }: { item: PlanItem; onOpen: () => void }) {
  return (
    <button
      type="button"
      title="Open the log"
      onClick={onOpen}
      className={cn(
        "nopan flex h-full w-full cursor-pointer flex-col justify-between rounded-md border border-border bg-background px-3 py-2 text-left text-foreground shadow-sm hover:bg-muted",
        BORDERS[item.status],
      )}
    >
      <span className="line-clamp-2 text-sm leading-tight font-medium">{item.title}</span>
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className={cn("size-2 rounded-full", DOTS[item.status])} />
        {ROLE_LABELS[item.role]} · {STATUS_LABELS[item.status]}
      </span>
    </button>
  );
}
