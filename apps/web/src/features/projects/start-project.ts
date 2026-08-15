import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { projectDescriptionFrom, projectNameFrom } from "./naming";
import { projectKeys } from "./queries";

export const PENDING_PROMPT_KEY = "crafter-pending-prompt";

export function useStartProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (prompt: string) => {
      const project = await api.projects.create({ name: projectNameFrom(prompt), description: projectDescriptionFrom(prompt) });
      const run = await api.runs.create(project.id, prompt);
      return { project, run };
    },
    onSuccess: ({ project }) => {
      client.setQueryData(projectKeys.one(project.id), project);
      void client.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}
