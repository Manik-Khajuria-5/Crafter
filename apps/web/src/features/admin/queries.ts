import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/app/session";
import { api } from "@/lib/api/client";
import type { GuestLinkInput, InviteInput } from "@/lib/api/types";

const keys = { me: ["me"], usage: ["admin", "usage"], invites: ["admin", "invites"], links: ["admin", "links"] } as const;

export function useIsAdmin(): boolean {
  const { user } = useSession();
  return useQuery({ queryKey: [...keys.me, user?.id], queryFn: api.admin.isAdmin, enabled: user !== null }).data ?? false;
}

export const useUsage = (days: number) => useQuery({ queryKey: [...keys.usage, days], queryFn: () => api.admin.usage(days), placeholderData: (previous) => previous });

export const useInvites = () => useQuery({ queryKey: keys.invites, queryFn: api.admin.invites });

export const useGuestLinks = () => useQuery({ queryKey: keys.links, queryFn: api.admin.guestLinks });

function useChange<Input, Output>(queryKey: readonly string[], mutationFn: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => void client.invalidateQueries({ queryKey }) });
}

export const useInvite = () => useChange(keys.invites, (input: InviteInput) => api.admin.invite(input));
export const useUninvite = () => useChange(keys.invites, (email: string) => api.admin.uninvite(email));
export const useCreateLink = () => useChange(keys.links, (input: GuestLinkInput) => api.admin.createLink(input));
export const useRevokeLink = () => useChange(keys.links, (id: string) => api.admin.revokeLink(id));
