import type { Publication } from "@/lib/api/types";

export type PublishPhase = { pending: boolean; label: string; error: string | null };

export function publishPhase(publication: Publication | null): PublishPhase {
  if (!publication) return { pending: false, label: "Not published yet.", error: null };
  const { action, status, url, error } = publication;
  if (status === "PENDING") {
    return { pending: true, label: action === "publish" ? "Building and publishing…" : "Taking the site offline…", error: null };
  }
  const label = url ? "Live at" : "Offline.";
  return { pending: false, label, error: status === "FAILED" ? `Could not ${action}: ${error ?? "unknown problem"}` : null };
}
