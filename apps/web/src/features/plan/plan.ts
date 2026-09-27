import type { AgentRole, PlannedTodo, TodoStatus } from "@crafter/shared/client";
import type { RunFeed } from "@/features/run/events-reducer";

export type PlanItem = PlannedTodo & { status: TodoStatus; summary: string };

export type Placed = { item: PlanItem; x: number; y: number };

export const NODE_WIDTH = 220;
export const NODE_HEIGHT = 76;
const GAP_X = 70;
const GAP_Y = 28;

export const ROLE_LABELS: Record<AgentRole, string> = {
  coder: "Coder",
  uiExpert: "UI expert",
  tester: "Tester",
  debugger: "Debugger",
  researcher: "Researcher",
};

export const STATUS_LABELS: Record<TodoStatus, string> = {
  PENDING: "Waiting",
  RUNNING: "Working",
  DONE: "Done",
  FAILED: "Failed",
  SKIPPED: "Skipped",
};

export function planOf(feed: RunFeed): PlanItem[] {
  let items: PlanItem[] = [];
  for (const { event } of feed.events) {
    if (event.type === "todo_planned") items = event.todos.map((todo) => ({ ...todo, status: "PENDING", summary: "" }));
    if (event.type !== "todo_updated") continue;
    const { key, status, summary = "" } = event;
    items = items.map((item) => (item.key === key ? { ...item, status, summary } : item));
  }
  return items;
}

export function depthsOf(items: Pick<PlanItem, "key" | "dependsOn">[]): Map<string, number> {
  const depths = new Map(items.map(({ key }) => [key, 0]));
  for (let pass = 0; pass < items.length; pass += 1) {
    for (const { key, dependsOn } of items) {
      const needed = dependsOn.map((name) => (depths.get(name) ?? -1) + 1);
      depths.set(key, Math.min(items.length - 1, Math.max(0, ...needed)));
    }
  }
  return depths;
}

export function placeItems(items: PlanItem[]): Placed[] {
  const depths = depthsOf(items);
  const columns = new Map<number, PlanItem[]>();
  for (const item of items) {
    const depth = depths.get(item.key)!;
    columns.set(depth, [...(columns.get(depth) ?? []), item]);
  }
  return items.map((item) => {
    const depth = depths.get(item.key)!;
    const column = columns.get(depth)!;
    const row = column.indexOf(item) - (column.length - 1) / 2;
    return { item, x: depth * (NODE_WIDTH + GAP_X), y: row * (NODE_HEIGHT + GAP_Y) };
  });
}
