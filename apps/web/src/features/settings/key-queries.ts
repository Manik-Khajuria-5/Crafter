import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { accessKey } from "@/features/access";
import { api } from "@/lib/api/client";
import type { OwnKeyState } from "@/lib/api/types";

const ownKey = ["settings", "key"] as const;

export const useOwnKey = () => useQuery({ queryKey: ownKey, queryFn: api.settings.key });

function useStoreKey(message: string) {
  const client = useQueryClient();
  return (state: OwnKeyState) => {
    client.setQueryData(ownKey, state);
    void client.invalidateQueries({ queryKey: accessKey });
    toast.success(message);
  };
}

export function useSaveKey() {
  const onSuccess = useStoreKey("Your key is saved");
  return useMutation({ mutationFn: (apiKey: string) => api.settings.saveKey(apiKey), meta: { inlineError: true }, gcTime: 0, onSuccess });
}

export function useRemoveKey() {
  const onSuccess = useStoreKey("Your key was removed");
  return useMutation({ mutationFn: () => api.settings.removeKey(), onSuccess });
}
