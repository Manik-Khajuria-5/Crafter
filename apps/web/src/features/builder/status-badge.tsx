import type { RunStatus } from "@crafter/shared/client";
import { cn } from "@/lib/cn";

const LABELS: Record<RunStatus, string> = {
  IN_PROGRESS: "Building",
  CLARIFICATION_NEEDED: "Needs your answer",
  AWAITING_DESIGN_SELECTION: "Pick a design",
  AWAITING_UI_PREFERENCE: "Needs your input",
  COMPLETED: "Ready",
  FAILED: "Failed",
  STOPPED: "Stopped",
};

const WAITING = "bg-amber-500/15 text-amber-800 dark:text-amber-400";

const TONES: Partial<Record<RunStatus, string>> = {
  IN_PROGRESS: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  CLARIFICATION_NEEDED: WAITING,
  AWAITING_DESIGN_SELECTION: WAITING,
  AWAITING_UI_PREFERENCE: WAITING,
  COMPLETED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  FAILED: "bg-destructive/15 text-destructive",
};

export function StatusBadge({ status }: { status: RunStatus }) {
  return (
    <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[status] ?? "bg-muted text-muted-foreground")}>
      {LABELS[status]}
    </span>
  );
}
