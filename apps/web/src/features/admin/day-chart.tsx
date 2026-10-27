import { useState } from "react";

export type DayValue = { day: string; value: number };

type DayChartProps = { title: string; values: DayValue[]; format: (value: number) => string };

const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });

export function DayChart({ title, values, format }: DayChartProps) {
  const [active, setActive] = useState<string | null>(null);
  const peak = Math.max(...values.map(({ value }) => value), 0);
  const shown = values.find(({ day }) => day === active);

  return (
    <figure className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-xs">
      <figcaption className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{title}</span>
        <span role="status" className="text-muted-foreground">
          {shown ? `${dayLabel(shown.day)}: ${format(shown.value)}` : `peak ${format(peak)}`}
        </span>
      </figcaption>
      <div className="flex h-32 items-stretch gap-0.5 border-b border-border" onMouseLeave={() => setActive(null)}>
        {values.map(({ day, value }) => (
          <button
            key={day}
            type="button"
            aria-label={`${dayLabel(day)}: ${format(value)}`}
            onMouseEnter={() => setActive(day)}
            onFocus={() => setActive(day)}
            onBlur={() => setActive(null)}
            className="flex min-w-0 flex-1 items-end justify-center outline-none hover:bg-muted focus-visible:bg-muted"
          >
            <span className="w-full max-w-6 rounded-t-sm bg-chart" style={{ height: peak > 0 && value > 0 ? `max(2px, ${(value / peak) * 100}%)` : 0 }} />
          </button>
        ))}
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{values[0] ? dayLabel(values[0].day) : ""}</span>
        <span>{values.at(-1) ? dayLabel(values.at(-1)!.day) : ""}</span>
      </div>
      <details className="text-xs">
        <summary className="cursor-pointer text-muted-foreground">Show as a table</summary>
        <table className="mt-2 w-full tabular-nums">
          <tbody>
            {values.map(({ day, value }) => (
              <tr key={day}>
                <th scope="row" className="text-left font-normal">{dayLabel(day)}</th>
                <td className="text-right">{format(value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
