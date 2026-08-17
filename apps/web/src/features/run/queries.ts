import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";

export const runKeys = {
  forProject: (projectId: string) => ["projects", projectId, "runs"] as const,
};

export const useRuns = (projectId: string) =>
  useQuery({ queryKey: runKeys.forProject(projectId), queryFn: () => api.runs.list(projectId) });
