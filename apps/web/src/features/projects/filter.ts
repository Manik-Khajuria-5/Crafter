import type { Project } from "@/lib/api/types";

export type ProjectFilter = { query: string; starredOnly: boolean };

export function filterProjects(projects: Project[], { query, starredOnly }: ProjectFilter): Project[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return projects
    .filter(({ name, description, starred }) => {
      const text = `${name} ${description ?? ""}`.toLowerCase();
      return (!starredOnly || starred) && words.every((word) => text.includes(word));
    })
    .sort((a, b) => Number(b.starred) - Number(a.starred) || b.updatedAt.localeCompare(a.updatedAt));
}
