import { cn } from "@/lib/cn";

type TemplateProgressProps = { count: number; active: number; running: boolean; onDone: () => void };

export function TemplateProgress({ count, active, running, onDone }: TemplateProgressProps) {
  return (
    <div aria-hidden className="flex justify-center gap-1.5 motion-reduce:hidden">
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className={cn("h-1.5 overflow-hidden rounded-full transition-all duration-500", index === active ? "w-20 bg-white/80" : "w-1.5 bg-slate-900/20")}
        >
          {index === active ? (
            <span
              onAnimationEnd={onDone}
              style={{ animationPlayState: running ? "running" : "paused" }}
              className="countdown block h-full rounded-full bg-linear-to-r from-[#f4573a] via-[#b06bb0] to-[#4f5bea]"
            />
          ) : null}
        </span>
      ))}
    </div>
  );
}
