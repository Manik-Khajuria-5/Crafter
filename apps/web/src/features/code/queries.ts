import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";

export const fileKeys = {
  list: (projectId: string) => ["projects", projectId, "files"] as const,
  content: (projectId: string, path: string) => ["projects", projectId, "files", path] as const,
};

export const useFiles = (projectId: string, enabled = true) =>
  useQuery({ queryKey: fileKeys.list(projectId), queryFn: () => api.files.list(projectId), enabled });

export const useFileContent = (projectId: string, path: string | null) =>
  useQuery({ queryKey: fileKeys.content(projectId, path ?? ""), queryFn: () => api.files.read(projectId, path!), enabled: path !== null });
