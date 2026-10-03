import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { Publication, PublicationState } from "@/lib/api/types";

const publicationKey = (projectId: string) => ["projects", projectId, "publication"] as const;

const POLL_MS = 1_500;

export const usePublication = (projectId: string) =>
  useQuery({
    queryKey: publicationKey(projectId),
    queryFn: () => api.publication.get(projectId),
    refetchInterval: ({ state }) => (state.data?.publication?.status === "PENDING" ? POLL_MS : false),
  });

function useStored(projectId: string) {
  const client = useQueryClient();
  return (publication: Publication) =>
    client.setQueryData<PublicationState>(publicationKey(projectId), { publication, suggestedSlug: publication.slug });
}

export function usePublish(projectId: string) {
  const store = useStored(projectId);
  return useMutation({ mutationFn: (slug: string) => api.publication.publish(projectId, slug), meta: { inlineError: true }, onSuccess: store });
}

export function useUnpublish(projectId: string) {
  const store = useStored(projectId);
  return useMutation({ mutationFn: () => api.publication.unpublish(projectId), meta: { inlineError: true }, onSuccess: store });
}
