import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { addRun } from "@/features/run/queries";
import { api } from "@/lib/api/client";

const versionsKey = (projectId: string) => ["projects", projectId, "versions"] as const;

export const useVersions = (projectId: string) =>
  useQuery({ queryKey: versionsKey(projectId), queryFn: () => api.history.versions(projectId), staleTime: 0 });

export function useRewind(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (versionId: string) => api.history.rewind(projectId, versionId),
    onSuccess: (run) => addRun(client, run),
  });
}
