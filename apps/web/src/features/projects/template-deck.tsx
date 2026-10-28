import { cn } from "@/lib/cn";
import { TEMPLATES } from "./templates";

const PLACES = [
  "z-30",
  "z-20 -translate-y-[8.5%] scale-[0.93]",
  "z-10 -translate-y-[17%] scale-[0.86]",
];
const WAITING = "z-0 -translate-y-[22%] scale-[0.8] opacity-0";
const LEAVING = "z-40 translate-x-[18%] translate-y-[6%] rotate-6 opacity-0";

const placeOf = (index: number, active: number) => {
  const behind = (index - active + TEMPLATES.length) % TEMPLATES.length;
  return PLACES[behind] ?? (behind === TEMPLATES.length - 1 ? LEAVING : WAITING);
};

export function TemplateDeck({ active }: { active: number }) {
  return (
    <div aria-hidden className="relative mt-[7%] aspect-8/5 w-full">
      {TEMPLATES.map(({ id }, index) => (
        <img
          key={id}
          src={`/templates/${id}.webp`}
          alt=""
          width={1440}
          height={900}
          loading="lazy"
          className={cn(
            "pointer-events-none absolute inset-0 size-full rounded-xl object-cover shadow-float ring-1 ring-black/10 transition-all duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none sm:rounded-2xl",
            placeOf(index, active),
          )}
        />
      ))}
    </div>
  );
}
