import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type WorkspaceTab = "preview" | "code" | "changes";

const TABS: { id: WorkspaceTab; label: string }[] = [
  { id: "preview", label: "Preview" },
  { id: "code", label: "Code" },
  { id: "changes", label: "Changes" },
];

export function WorkspaceTabs({ render }: { render: (tab: WorkspaceTab) => ReactNode }) {
  const [tab, setTab] = useState<WorkspaceTab>("preview");
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="tablist" className="flex h-9 shrink-0 items-center gap-1 border-b border-border px-2">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn("rounded px-2 py-1 text-xs", tab === id ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}
          >
            {label}
          </button>
        ))}
      </div>
      {render(tab)}
    </div>
  );
}
