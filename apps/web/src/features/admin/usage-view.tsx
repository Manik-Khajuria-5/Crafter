import type { UsageReport } from "@/lib/api/types";
import { DayChart } from "./day-chart";

export const dollars = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
export const whole = (value: number) => new Intl.NumberFormat("en-US", { notation: value >= 10_000 ? "compact" : "standard" }).format(value);

export function UsageView({ report }: { report: UsageReport }) {
  const { totals, daily, topUsers } = report;
  const runs = Object.values(totals.runs).reduce((sum, count) => sum + count, 0);
  const tiles = [
    ["Runs", whole(runs)],
    ["Failed runs", whole(totals.runs.FAILED ?? 0)],
    ["Model cost", dollars(totals.costUsd)],
    ["Tokens", whole(totals.tokens)],
    ["Users", whole(totals.users)],
    ["Live sites", whole(totals.publishedSites)],
  ];
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 md:grid-cols-2">
        <DayChart title="Runs per day" values={daily.map(({ day, runs: value }) => ({ day, value }))} format={whole} />
        <DayChart title="Model cost per day" values={daily.map(({ day, costUsd: value }) => ({ day, value }))} format={dollars} />
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card p-5 shadow-xs">
        <table className="w-full text-sm">
        <caption className="pb-2 text-left font-medium">Most active users</caption>
        <thead className="text-left text-xs text-muted-foreground">
          <tr>
            {["User", "Access", "Steps used", "Runs", "Cost"].map((name) => <th key={name} className="py-1 font-normal">{name}</th>)}
          </tr>
        </thead>
        <tbody>
          {topUsers.map((user) => (
            <tr key={user.id} className="border-t border-border tabular-nums">
              <td className="py-2.5">{user.email}</td>
              <td>{user.tier ?? "none"}</td>
              <td>{whole(user.stepsUsed)}</td>
              <td>{whole(user.runs)}</td>
              <td>{dollars(user.costUsd)}</td>
            </tr>
          ))}
        </tbody>
        </table>
      </div>
    </div>
  );
}
