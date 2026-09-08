import { isPaused, type RunStatus } from "@crafter/shared/client";
import type { RunFeed } from "./events-reducer";

export type Phase = {
  running: boolean;
  waiting: boolean;
  composerHint: string;
  previewHint: string;
};

const IDLE: Phase = { running: false, waiting: false, composerHint: "Ask for a change…", previewHint: "The preview appears here." };

const WAITING_HINTS: Partial<Record<RunStatus, string>> = {
  CLARIFICATION_NEEDED: "Answer the questions to start the build",
  AWAITING_DESIGN_SELECTION: "Pick a design to continue",
  AWAITING_UI_PREFERENCE: "Share your preferences to continue",
};

export function phaseOf(feed: RunFeed): Phase {
  if (!feed.runId || feed.ended) return IDLE;
  if (isPaused(feed.status)) {
    const hint = WAITING_HINTS[feed.status] ?? "Crafter is waiting for you";
    return { running: false, waiting: true, composerHint: `${hint}…`, previewHint: `${hint}.` };
  }
  if (feed.status !== "IN_PROGRESS") return IDLE;
  return { running: true, waiting: false, composerHint: "Crafter is working…", previewHint: "Starting the preview…" };
}

export const changedApp = (feed: RunFeed) => feed.events.some(({ event }) => event.type === "round_completed" || event.type === "preview_ready");
