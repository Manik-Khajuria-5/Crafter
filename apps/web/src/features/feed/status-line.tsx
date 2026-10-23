import type { RunFeed } from "@/features/run/events-reducer";
import { statusLine } from "./describe";

export function StatusLine({ feed }: { feed: RunFeed }) {
  const text = statusLine(feed);
  if (!text) return null;
  const busy = feed.status === "IN_PROGRESS";
  return (
    <div role="status" className="flex items-center gap-2 px-5 py-2 text-xs text-muted-foreground">
      {busy ? <span className="size-2 animate-pulse rounded-full bg-brand" /> : null}
      <span className="truncate">{text}</span>
    </div>
  );
}
