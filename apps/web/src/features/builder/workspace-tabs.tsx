import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { shortcutLabel } from "@/lib/shortcuts";

export type WorkspaceTab = "preview" | "code" | "changes" | "history" | "plan";

export type TabInfo = { id: WorkspaceTab; label: string; shortcut: string };

export const TABS: TabInfo[] = [
  { id: "preview", label: "Preview", shortcut: "mod+1" },
  { id: "code", label: "Code", shortcut: "mod+2" },
  { id: "changes", label: "Changes", shortcut: "mod+3" },
  { id: "history", label: "History", shortcut: "mod+4" },
];

export const PLAN_TAB: TabInfo = { id: "plan", label: "Plan", shortcut: "mod+5" };

type WorkspaceTabsProps = { tabs: TabInfo[]; tab: WorkspaceTab; onChange: (tab: WorkspaceTab) => void; children: ReactNode };

export function WorkspaceTabs({ tabs, tab, onChange, children }: WorkspaceTabsProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="tablist" className="flex h-9 shrink-0 items-center gap-1 border-b border-border px-2">
        {tabs.map(({ id, label, shortcut }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            title={shortcutLabel(shortcut)}
            onClick={() => onChange(id)}
            className={cn("rounded px-2 py-1 text-xs", tab === id ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}
          >
            {label}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
