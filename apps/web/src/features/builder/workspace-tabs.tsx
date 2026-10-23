import { CodeXml, Eye, GitCompare, History, Workflow, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { shortcutLabel } from "@/lib/shortcuts";

export type WorkspaceTab = "preview" | "code" | "changes" | "history" | "plan";

export type TabInfo = { id: WorkspaceTab; icon: LucideIcon; label: string; shortcut: string };

export const TABS: TabInfo[] = [
  { id: "preview", icon: Eye, label: "Preview", shortcut: "mod+1" },
  { id: "code", icon: CodeXml, label: "Code", shortcut: "mod+2" },
  { id: "changes", icon: GitCompare, label: "Changes", shortcut: "mod+3" },
  { id: "history", icon: History, label: "History", shortcut: "mod+4" },
];

export const PLAN_TAB: TabInfo = { id: "plan", icon: Workflow, label: "Plan", shortcut: "mod+5" };

type WorkspaceTabsProps = { tabs: TabInfo[]; tab: WorkspaceTab; onChange: (tab: WorkspaceTab) => void; children: ReactNode };

export function WorkspaceTabs({ tabs, tab, onChange, children }: WorkspaceTabsProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="tablist" className="flex h-11 shrink-0 items-center gap-1 overflow-x-auto border-b border-border px-2">
        {tabs.map(({ id, icon: Icon, label, shortcut }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            title={shortcutLabel(shortcut)}
            onClick={() => onChange(id)}
            className={cn("flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring", tab === id ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}
          >
            <Icon aria-hidden className={cn("size-4", tab === id && "text-brand")} />
            {label}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
