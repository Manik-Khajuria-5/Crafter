import type { Question, RunStatus } from "@crafter/shared/client";
import type { RunFeed } from "@/features/run/events-reducer";
import { latestEvent } from "@/features/run/latest";

export type QuestionCopy = { banner: string; label: string; title: string; hint: string };

export type PendingQuestions = { eventId: number; questions: Question[]; copy: QuestionCopy };

const KINDS: Partial<Record<RunStatus, { type: "clarification_needed" | "ui_preference_needed"; copy: QuestionCopy }>> = {
  CLARIFICATION_NEEDED: {
    type: "clarification_needed",
    copy: {
      banner: "Crafter needs a few answers before it builds.",
      label: "Clarifying questions",
      title: "A few questions first",
      hint: "Answer what you can. Crafter picks sensible defaults for the rest.",
    },
  },
  AWAITING_UI_PREFERENCE: {
    type: "ui_preference_needed",
    copy: {
      banner: "Crafter wants to know how your app should look.",
      label: "Style questions",
      title: "How should it look?",
      hint: "Crafter draws a few designs from your answers. You pick one next.",
    },
  },
};

export function pendingQuestions(feed: RunFeed): PendingQuestions | null {
  const kind = KINDS[feed.status];
  const asked = kind && latestEvent(feed, kind.type);
  return asked ? { eventId: asked.id, questions: asked.event.questions, copy: kind.copy } : null;
}
