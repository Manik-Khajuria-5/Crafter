import type { AgentEventOf } from "@crafter/shared/client";
import type { RunFeed } from "@/features/run/events-reducer";

export type DesignChoice = { eventId: number; variants: AgentEventOf<"select_design">["variants"] };

const POLICY = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:">`;

export function pendingDesigns(feed: RunFeed): DesignChoice | null {
  if (feed.status !== "AWAITING_DESIGN_SELECTION") return null;
  const asked = feed.events.findLast(({ event }) => event.type === "select_design");
  return asked?.event.type === "select_design" ? { eventId: asked.id, variants: asked.event.variants } : null;
}

export function lockedDown(html: string): string {
  const opening = /<head[^>]*>/i.exec(html) ?? /<html[^>]*>/i.exec(html);
  if (!opening) return `${POLICY}${html}`;
  const end = opening.index + opening[0].length;
  return `${html.slice(0, end)}${POLICY}${html.slice(end)}`;
}
