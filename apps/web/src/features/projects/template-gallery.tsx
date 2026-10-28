import { ArrowUp } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { TemplateDeck } from "./template-deck";
import { TEMPLATES, type Template } from "./templates";

export function TemplateGallery({ onPick }: { onPick: (template: Template) => void }) {
  const [active, setActive] = useState(0);
  const template = TEMPLATES[active]!;

  return (
    <section
      id="templates"
      aria-labelledby="templates-heading"
      style={{ backgroundColor: template.tint }}
      className="grid gap-x-14 gap-y-6 overflow-hidden rounded-3xl p-5 text-slate-900 transition-colors duration-500 sm:p-10 lg:grid-cols-[17rem_minmax(0,1fr)] lg:p-12"
    >
      <div className="flex min-w-0 flex-col gap-6 lg:gap-8">
        <h2 id="templates-heading" className="text-3xl font-semibold tracking-tight text-balance">
          Start from a template
        </h2>
        <ul className="flex gap-1 max-lg:-mx-5 max-lg:overflow-x-auto max-lg:px-5 max-lg:pb-1 lg:flex-col">
          {TEMPLATES.map(({ id, title, blurb }, index) => (
            <li key={id} className="shrink-0">
              <button
                type="button"
                aria-pressed={index === active}
                onClick={() => setActive(index)}
                className={cn(
                  "w-full rounded-lg text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-slate-900 max-lg:rounded-full max-lg:px-3.5 max-lg:py-1.5 lg:py-1",
                  index === active ? "max-lg:bg-slate-900 max-lg:text-white" : "text-slate-900/60 hover:text-slate-900 max-lg:bg-white/50",
                )}
              >
                <span className="block font-semibold tracking-tight lg:text-2xl">{title}</span>
                <span className={cn("grid transition-[grid-template-rows] duration-300 motion-reduce:transition-none max-lg:hidden", index === active ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                  <span className="overflow-hidden text-sm text-slate-900/75">{blurb}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        <TemplateDeck active={active} />
        <div className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-float sm:flex-row sm:items-end sm:justify-between sm:p-5">
          <p aria-live="polite" className="max-w-prose text-sm text-slate-700 sm:min-h-20">
            {template.prompt}
          </p>
          <button
            type="button"
            onClick={() => onPick(template)}
            className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white outline-none transition-colors hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            Use this template
            <ArrowUp aria-hidden className="size-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
