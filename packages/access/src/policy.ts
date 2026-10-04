import type { AccessGrant, AccessTier } from "@crafter/db";
import { z } from "zod";

export const accessEnvShape = {
  ACCESS_MODE: z.enum(["open", "invite"]).default("open"),
  TRIAL_STEP_LIMIT: z.coerce.number().int().nonnegative().default(150),
  MEMBER_STEP_LIMIT: z.coerce.number().int().positive().default(5_000),
};

export type AccessPolicy = { mode: "open" | "invite"; trialSteps: number; memberSteps: number };

export const accessPolicyFrom = (env: z.infer<z.ZodObject<typeof accessEnvShape>>): AccessPolicy => ({
  mode: env.ACCESS_MODE,
  trialSteps: env.TRIAL_STEP_LIMIT,
  memberSteps: env.MEMBER_STEP_LIMIT,
});

export type AccessEnd = "expired" | "used_up";

export type AccessState = {
  tier: AccessTier;
  stepLimit: number;
  stepsLeft: number;
  expiresAt: Date | null;
  ended: AccessEnd | null;
};

export function stateOf(grant: AccessGrant, now = new Date()): AccessState {
  const { tier, stepLimit, expiresAt } = grant;
  const stepsLeft = Math.max(0, stepLimit - grant.stepsUsed);
  const expired = expiresAt !== null && expiresAt <= now;
  return { tier, stepLimit, stepsLeft, expiresAt, ended: expired ? "expired" : stepsLeft === 0 ? "used_up" : null };
}

export const cleanEmail = (email: string) => email.trim().toLowerCase();
