import { useState } from "react";
import { cn } from "@/lib/cn";

const HABITS = [
  { name: "Read ten pages", streak: 12, done: true },
  { name: "Walk after lunch", streak: 4, done: false },
  { name: "Water the plants", streak: 7, done: false },
];

type HabitAppProps = { styled: boolean; list: boolean; streaks: boolean };

export function HabitApp({ styled, list, streaks }: HabitAppProps) {
  const [habits, setHabits] = useState(HABITS);
  const toggle = (name: string) =>
    setHabits((current) => current.map((habit) => (habit.name === name ? { ...habit, done: !habit.done, streak: habit.streak + (habit.done ? -1 : 1) } : habit)));

  return (
    <div className={cn("flex h-full flex-col gap-5 p-6 text-left sm:p-10 transition-colors duration-500", styled ? "bg-emerald-50 text-emerald-950" : "bg-white text-neutral-900")}>
      <p className={cn("text-3xl font-semibold tracking-tight", !list && "opacity-40")}>Today</p>
      <ul className="flex flex-col gap-2">
        {habits.map(({ name, streak, done }) =>
          list ? (
            <li key={name}>
              <button
                type="button"
                aria-pressed={done}
                onClick={() => toggle(name)}
                className="flex w-full items-center gap-3 rounded-xl bg-white p-4 text-left text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <span aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-emerald-700 text-xs", done && "bg-emerald-700 text-white")}>
                  {done ? "✓" : ""}
                </span>
                <span className="flex-1">{name}</span>
                {streaks ? <span className="text-xs text-emerald-800">{streak} days</span> : null}
              </button>
            </li>
          ) : (
            <li key={name} aria-hidden className="h-13 rounded-xl bg-black/5" />
          ),
        )}
      </ul>
    </div>
  );
}
