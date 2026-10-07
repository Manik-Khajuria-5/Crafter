import type { Access } from "@/lib/api/types";

const DAY_MS = 24 * 60 * 60 * 1000;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export function accessNotice(access: Access, now = Date.now()): string | null {
  if (access.ended) return null;
  const parts: string[] = [];
  if (!access.ownKey && access.tier !== "member") parts.push(`${plural(access.stepsLeft, "build step")} left`);
  else if (!access.ownKey && access.stepsLeft <= access.stepLimit * 0.1) parts.push(`${plural(access.stepsLeft, "build step")} left`);
  if (access.expiresAt) parts.push(`access ends in ${plural(Math.max(1, Math.ceil((Date.parse(access.expiresAt) - now) / DAY_MS)), "day")}`);
  return parts.length > 0 ? parts.join(", ") : null;
}

export const ENDED_COPY = {
  used_up: {
    title: "You have used all your build steps",
    body: "Your projects are safe. Add your own Anthropic API key to keep building.",
  },
  expired: {
    title: "Your access has ended",
    body: "Your projects are still here to look at. Ask the person who invited you for a new invite to keep building.",
  },
} as const;
