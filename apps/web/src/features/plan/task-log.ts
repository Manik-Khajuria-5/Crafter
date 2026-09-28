import { ActivityReader, type ActivityEntry } from "@/features/chat/activity";
import type { RunFeed } from "@/features/run/events-reducer";
import type { PlanItem } from "./plan";

export const HELPERS = [
  { task: "@fix", title: "Debugger" },
  { task: "@review", title: "Tester" },
];

export function taskLog(feed: RunFeed, task: string): ActivityEntry[] {
  const reader = new ActivityReader();
  return feed.events.flatMap((envelope): ActivityEntry[] => {
    const { event, id } = envelope;
    if (event.task !== task) return [];
    if (event.type !== "build_error") return reader.read(envelope);
    return [{ key: `${feed.runId}:${id}`, role: "error", text: event.file ? `${event.file}: ${event.message}` : event.message }];
  });
}

export const helpersIn = (feed: RunFeed) => HELPERS.filter(({ task }) => feed.events.some(({ event }) => event.task === task));

export function headingFor(task: string, items: PlanItem[]): { title: string; item?: PlanItem } {
  const item = items.find(({ key }) => key === task);
  if (item) return { title: item.title, item };
  return { title: HELPERS.find((helper) => helper.task === task)?.title ?? task };
}
