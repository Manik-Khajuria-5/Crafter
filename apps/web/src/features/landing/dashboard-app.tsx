import { CalendarDays, LayoutDashboard, Receipt, Settings, Users } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const count = (value: number) => value.toLocaleString("en-US");
const METRICS = [
  { name: "Revenue", days: [1420, 1680, 1510, 1890, 1760, 2150, 2070], format: (value: number) => `$${count(value)}` },
  { name: "New users", days: [210, 240, 225, 280, 265, 320, 300], format: count },
  { name: "Orders", days: [36, 42, 38, 47, 44, 54, 51], format: count },
];
const ORDERS = [
  { name: "Maya Lind", plan: "Team plan", amount: "$240" },
  { name: "Jonas Weber", plan: "Starter plan", amount: "$29" },
  { name: "Priya Nair", plan: "Team plan", amount: "$240" },
];
const MENU = [LayoutDashboard, Users, Receipt, CalendarDays, Settings];

type DashboardAppProps = { styled: boolean; chart: boolean; orders: boolean; dark: boolean };

export function DashboardApp({ styled, chart, orders, dark }: DashboardAppProps) {
  const [chosen, setChosen] = useState(0);
  const { name, days, format } = METRICS[chosen]!;
  const peak = Math.max(...days);
  const panel = cn("rounded-lg border", dark ? "border-slate-700 bg-slate-800" : "border-slate-200 bg-white");
  const quiet = dark ? "text-slate-400" : "text-slate-500";

  return (
    <div className={cn("flex min-h-full overflow-hidden rounded-lg border text-xs shadow-sm transition-colors duration-500", dark ? "border-slate-700 bg-slate-900 text-slate-100" : "border-slate-200 bg-slate-50 text-slate-900", !styled && "grayscale")}>
      <div aria-hidden className={cn("flex w-10 shrink-0 flex-col items-center gap-4 border-r py-4", dark ? "border-slate-700" : "border-slate-200 bg-white")}>
        {MENU.map((Icon, index) => (
          <Icon key={index} className={cn("size-4", index === 0 ? (dark ? "text-indigo-300" : "text-indigo-600") : quiet)} />
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-3">
        <p className="text-sm font-semibold">This week</p>
        <div className="grid grid-cols-3 gap-2">
          {METRICS.map((metric, index) => (
            <button
              key={metric.name}
              type="button"
              aria-pressed={index === chosen}
              onClick={() => setChosen(index)}
              className={cn(panel, "min-w-0 p-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-indigo-400", index === chosen && "border-indigo-500")}
            >
              <span className={cn("block truncate", quiet)}>{metric.name}</span>
              <span className="text-sm font-semibold">{metric.format(metric.days.reduce((sum, value) => sum + value, 0))}</span>
            </button>
          ))}
        </div>
        <div className={cn(panel, "p-3")}>
          <p className="font-medium">{name} by day</p>
          {chart ? (
            <ol aria-label={`${name} by day`} className="mt-5 flex h-28 gap-1">
              {days.map((value, index) => (
                <li key={DAYS[index]} className="group relative flex flex-1 flex-col items-center justify-end gap-1">
                  <span className="sr-only">{`${DAYS[index]}: ${format(value)}`}</span>
                  <span aria-hidden className={cn("font-medium", value !== peak && "opacity-0 transition-opacity group-hover:opacity-100")}>{format(value)}</span>
                  <span aria-hidden className={cn("w-4 rounded-t transition-[height] duration-500", dark ? "bg-indigo-400" : "bg-indigo-500")} style={{ height: `${(value / peak) * 64}%` }} />
                  <span aria-hidden className={quiet}>{DAYS[index]}</span>
                </li>
              ))}
            </ol>
          ) : (
            <div className={cn("mt-5 h-28 rounded", dark ? "bg-slate-700" : "bg-slate-100")} />
          )}
        </div>
        <div className={cn(panel, "p-3")}>
          <p className="font-medium">Recent orders</p>
          <ul className="mt-2 flex flex-col gap-2">
            {ORDERS.map((order) =>
              orders ? (
                <li key={order.name} className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    {order.name} <span className={quiet}>{order.plan}</span>
                  </span>
                  <span className="font-medium">{order.amount}</span>
                </li>
              ) : (
                <li key={order.name} aria-hidden className={cn("h-4 rounded", dark ? "bg-slate-700" : "bg-slate-100")} />
              ),
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
