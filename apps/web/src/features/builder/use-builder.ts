import { useProject } from "@/features/projects/queries";
import { useEffect } from "react";
import { useRefreshAfterRun, useRuns } from "@/features/run/queries";
import { useRunEvents } from "@/features/run/use-run-events";

export function useBuilder(projectId: string) {
  const project = useProject(projectId);
  const runs = useRuns(projectId);
  const latest = runs.data?.[0] ?? null;
  const feed = useRunEvents(latest?.id ?? null, latest?.status);
  const refresh = useRefreshAfterRun(projectId);
  const settled = feed.ended && latest?.status === "IN_PROGRESS";
  useEffect(() => {
    if (settled) refresh();
  }, [settled, refresh]);
  const previewUrl = feed.previewUrl ?? project.data?.previewUrl ?? null;
  return { project, runs, latest, feed, previewUrl };
}

export type Builder = ReturnType<typeof useBuilder>;
