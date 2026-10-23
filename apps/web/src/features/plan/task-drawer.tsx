import { X } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ChatTranscript } from "@/features/chat/chat-transcript";
import type { RunFeed } from "@/features/run/events-reducer";
import { ROLE_LABELS, STATUS_LABELS, type PlanItem } from "./plan";
import { headingFor, taskLog } from "./task-log";

type TaskDrawerProps = { feed: RunFeed; items: PlanItem[]; task: string; onClose: () => void };

function Facts({ item, items }: { item: PlanItem; items: PlanItem[] }) {
  const needs = item.dependsOn.map((key) => items.find((other) => other.key === key)?.title ?? key);
  return (
    <div className="flex flex-col gap-2 border-b border-border p-4 text-sm">
      <p className="text-xs text-muted-foreground">
        {ROLE_LABELS[item.role]} · {STATUS_LABELS[item.status]}
        {needs.length > 0 ? ` · after ${needs.join(", ")}` : ""}
      </p>
      <details>
        <summary className="cursor-pointer text-xs font-medium">What it was asked to do</summary>
        <p className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap">{item.detail}</p>
      </details>
      {item.status === "FAILED" || item.status === "SKIPPED" ? <p className="text-destructive">{item.summary}</p> : null}
    </div>
  );
}

export function TaskDrawer({ feed, items, task, onClose }: TaskDrawerProps) {
  const { title, item } = headingFor(task, items);
  const entries = taskLog(feed, task);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <aside aria-label={`Log of ${title}`} className="absolute inset-y-0 right-0 z-10 flex w-full max-w-md flex-col border-l border-border rounded-r-xl bg-card shadow-float">
      <div className="flex items-center justify-between gap-2 border-b border-border py-2 pr-2 pl-4">
        <h2 className="truncate text-sm font-semibold">{title}</h2>
        <Button variant="ghost" size="icon" aria-label="Close log" onClick={onClose}>
          <X aria-hidden />
        </Button>
      </div>
      {item ? <Facts item={item} items={items} /> : null}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {entries.length > 0 ? <ChatTranscript entries={entries} /> : <p className="p-4 text-sm text-muted-foreground">Nothing has happened here yet.</p>}
      </div>
    </aside>
  );
}
