import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { Project, ProjectPatch } from "@/lib/api/types";

export const projectKeys = {
  all: ["projects"] as const,
  one: (id: string) => ["projects", id] as const,
};

export const useProjects = () => useQuery({ queryKey: projectKeys.all, queryFn: api.projects.list });

export const useProject = (id: string) => useQuery({ queryKey: projectKeys.one(id), queryFn: () => api.projects.get(id) });

export function useUpdateProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ProjectPatch }) => api.projects.update(id, patch),
    onSuccess: (project) => {
      client.setQueryData(projectKeys.one(project.id), project);
      client.setQueryData<Project[]>(projectKeys.all, (list) => list?.map((item) => (item.id === project.id ? project : item)));
    },
  });
}

export function useDeleteProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.projects.remove(id),
    onSuccess: (_, id) => {
      client.setQueryData<Project[]>(projectKeys.all, (list) => list?.filter((item) => item.id !== id));
      client.removeQueries({ queryKey: projectKeys.one(id) });
      toast.success("Project deleted");
    },
  });
}
