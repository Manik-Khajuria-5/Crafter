import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { authClient } from "@/lib/auth";
import { api } from "@/lib/api/client";
import type { SettingsPatch } from "@/lib/api/types";

const settingsKey = ["settings"] as const;

export const useSettings = () => useQuery({ queryKey: settingsKey, queryFn: api.settings.get });

export function useUpdateSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: SettingsPatch) => api.settings.update(patch),
    onSuccess: (settings, patch) => {
      client.setQueryData<Awaited<ReturnType<typeof api.settings.get>>>(settingsKey, (current) => current && { ...current, settings });
      if (patch.name !== undefined) authClient.$store.notify("$sessionSignal");
      toast.success("Settings saved");
    },
  });
}
