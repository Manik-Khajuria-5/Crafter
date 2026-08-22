import { useCallback } from "react";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { projectKeys } from "@/features/projects/queries";
import { api } from "@/lib/api/client";
import type { Run } from "@/lib/api/types";

export const runKeys = {
  forProject: (projectId: string) => ["projects", projectId, "runs"] as const,
};

export const useRuns = (projectId: string) =>
  useQuery({ queryKey: runKeys.forProject(projectId), queryFn: () => api.runs.list(projectId) });

export function useSendPrompt(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (prompt: string) => api.runs.create(projectId, prompt),
    meta: { inlineError: true },
    onSuccess: (run) => {
      client.setQueryData<Run[]>(runKeys.forProject(projectId), (runs) => [run, ...(runs ?? [])]);
      void client.invalidateQueries({ queryKey: projectKeys.all, exact: true });
    },
  });
}

export function useStopRun() {
  return useMutation({ mutationFn: (runId: string) => api.runs.stop(runId), onSuccess: () => void toast("Stopping the build…") });
}

export function useRefreshAfterRun(projectId: string) {
  const client = useQueryClient();
  return useCallback(() => {
    void client.invalidateQueries({ queryKey: runKeys.forProject(projectId) });
    void client.invalidateQueries({ queryKey: projectKeys.one(projectId), exact: true });
  }, [client, projectId]);
}
