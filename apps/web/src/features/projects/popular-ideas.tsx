import { ChartColumn, ListChecks, SquareKanban, Store, Users } from "lucide-react";
import { TEMPLATES, type Template } from "./templates";

const IDEAS = [
  { id: "dashboard", label: "SaaS Dashboard", icon: ChartColumn, tint: "text-indigo-500" },
  { id: "habits", label: "Habit Tracker", icon: ListChecks, tint: "text-emerald-500" },
  { id: "board", label: "Project Board", icon: SquareKanban, tint: "text-amber-500" },
  { id: "crm", label: "Customer CRM", icon: Users, tint: "text-sky-500" },
  { id: "store", label: "Micro Storefront", icon: Store, tint: "text-brand" },
];

export function PopularIdeas({ onPick }: { onPick: (template: Template) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
      <span className="mr-1 text-muted-foreground">Popular ideas:</span>
      {IDEAS.map(({ id, label, icon: Icon, tint }) => (
        <button
          key={id}
          type="button"
          onClick={() => onPick(TEMPLATES.find((template) => template.id === id)!)}
          className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 font-medium shadow-xs outline-none transition hover:-translate-y-px hover:shadow-float focus-visible:ring-2 focus-visible:ring-ring motion-reduce:hover:translate-y-0"
        >
          <Icon aria-hidden className={`size-3.5 ${tint}`} />
          {label}
        </button>
      ))}
    </div>
  );
}
