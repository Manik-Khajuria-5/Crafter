import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { projectKeys } from "@/features/projects/queries";
import { api } from "@/lib/api/client";

const statusKey = (projectId: string) => ["projects", projectId, "preview"] as const;

export const usePreviewStatus = (projectId: string, enabled: boolean) =>
  useQuery({ queryKey: statusKey(projectId), queryFn: () => api.preview.status(projectId), enabled, staleTime: 0 });

export function useRestartPreview(projectId: string, onRestarted: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.preview.restart(projectId),
    onSuccess: (preview) => {
      client.setQueryData(statusKey(projectId), preview);
      void client.invalidateQueries({ queryKey: projectKeys.one(projectId), exact: true });
      if (preview.running) toast.success("Preview restarted");
      else toast.error("The dev server did not come back, check the log");
      onRestarted();
    },
  });
}
