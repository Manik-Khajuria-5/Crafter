import { ArrowUp, Pause, Play } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { TemplateDeck } from "./template-deck";
import { TemplateProgress } from "./template-progress";
import { TEMPLATES, type Template } from "./templates";
import { useAutoplay } from "./use-autoplay";

export function TemplateGallery({ onPick }: { onPick: (template: Template) => void }) {
  const { active, setActive, next, playing, running, setPlaying, hold } = useAutoplay(TEMPLATES.length);
  const list = useRef<HTMLUListElement>(null);
  const template = TEMPLATES[active]!;

  useEffect(() => {
    const item = list.current?.children[active] as HTMLElement | undefined;
    list.current?.scrollTo?.({ left: (item?.offsetLeft ?? 0) - 20, behavior: "smooth" });
  }, [active]);

  return (
    <section
      {...hold}
      id="templates"
      aria-labelledby="templates-heading"
      style={{ backgroundColor: template.tint }}
      className="grid gap-x-14 gap-y-6 overflow-hidden rounded-3xl p-5 text-slate-900 transition-colors duration-500 sm:p-10 lg:grid-cols-[17rem_minmax(0,1fr)] lg:p-12"
    >
      <div className="flex min-w-0 flex-col gap-6 lg:gap-8">
        <h2 id="templates-heading" className="text-3xl font-semibold tracking-tight text-balance">
          Start from a template
        </h2>
        <ul ref={list} className="relative flex gap-1 max-lg:-mx-5 max-lg:overflow-x-auto max-lg:px-5 max-lg:pb-1 lg:flex-col">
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
        <TemplateProgress count={TEMPLATES.length} active={active} running={running} onDone={next} />
        <div className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-float sm:flex-row sm:items-end sm:justify-between sm:p-5">
          <div aria-live={playing ? "off" : "polite"} className="grid max-w-prose text-sm text-slate-700">
            {TEMPLATES.map(({ id, prompt }, index) => (
              <p key={id} aria-hidden={index !== active} className={cn("col-start-1 row-start-1", index !== active && "invisible")}>
                {prompt}
              </p>
            ))}
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              aria-label={playing ? "Pause the slideshow" : "Play the slideshow"}
              onClick={() => setPlaying(!playing)}
              className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 outline-none transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-slate-900 motion-reduce:hidden"
            >
              {playing ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}
            </button>
            <button
              type="button"
              onClick={() => onPick(template)}
              className="flex h-10 flex-1 whitespace-nowrap items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white outline-none transition-colors hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            >
              Use this template
              <ArrowUp aria-hidden className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
