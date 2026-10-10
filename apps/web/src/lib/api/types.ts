import type { CoderModel, RunStatus } from "@crafter/shared/client";

export type UsageReport = {
  totals: { users: number; projects: number; publishedSites: number; runs: Partial<Record<RunStatus, number>>; tokens: number; costUsd: number };
  daily: { day: string; runs: number; failed: number; tokens: number; costUsd: number }[];
  topUsers: { id: string; email: string; name: string; tier: string | null; stepsUsed: number; runs: number; costUsd: number }[];
};

export type Invite = { email: string; tier: string; stepLimit: number; accessUntil: string | null };
export type InviteInput = { email: string; steps?: number; days?: number };
export type GuestLink = { id: string; label: string; uses: number; maxUses: number; expiresAt: string };
export type GuestLinkInput = { label: string; steps: number; hours: number; uses: number; days: number };

export type User = { id: string; email: string; name: string };

export type Project = {
  id: string;
  ownerId: string;
  name: string;
  description: string | null;
  sandboxId: string | null;
  previewUrl: string | null;
  starred: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Run = {
  id: string;
  projectId: string;
  status: RunStatus;
  prompt: string;
  summary: string | null;
  error: string | null;
  rounds: number;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Version = {
  id: string;
  version: number;
  runId: string | null;
  round: number;
  summary: string;
  filesChanged: number;
  commitSha: string;
  status: "PENDING" | "UPLOADED" | "FAILED";
  createdAt: string;
};

export type Publication = {
  slug: string;
  action: "publish" | "unpublish";
  status: "PENDING" | "SUCCEEDED" | "FAILED";
  error: string | null;
  url: string | null;
  publishedAt: string | null;
};

export type PublicationState = { publication: Publication | null; suggestedSlug: string };

export type SubmittedAnswer = { questionId: string; answer: string };

export type RunReply = { answers?: SubmittedAnswer[]; designId?: string };

export type Design = { id: string; title: string; html: string };

export type ProjectInput = { name: string; description?: string };
export type ProjectPatch = { name?: string; description?: string | null; starred?: boolean };

export type WorkspaceFile = { path: string; size?: number };

export type PreviewStatus = { running: boolean; url: string; log: string };

export type Settings = { profile: { name: string; email: string; image: string | null }; preferredModel: CoderModel };
export type ModelOption = { id: CoderModel; label: string; note: string };
export type AccessEnd = "expired" | "used_up";
export type Access = { tier: "member" | "guest" | "trial"; stepLimit: number; stepsLeft: number; expiresAt: string | null; ended: AccessEnd | null; ownKey: boolean };
export type OwnKeyState = { key: { hint: string; savedAt: string } | null; available: boolean };
export type SettingsPatch = { name?: string; preferredModel?: CoderModel | null };
