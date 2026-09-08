import type { Question } from "@crafter/shared/client";
import type { RunFeed } from "@/features/run/events-reducer";

export type PendingQuestions = { eventId: number; questions: Question[] };

export function pendingQuestions(feed: RunFeed): PendingQuestions | null {
  if (feed.status !== "CLARIFICATION_NEEDED") return null;
  const asked = feed.events.findLast(({ event }) => event.type === "clarification_needed");
  return asked?.event.type === "clarification_needed" ? { eventId: asked.id, questions: asked.event.questions } : null;
}
