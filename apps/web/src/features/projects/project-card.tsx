import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Project } from "@/lib/api/types";
import { timeAgo } from "@/lib/time";
import { useDeleteProject, useUpdateProject } from "./queries";

export function ProjectCard({ project }: { project: Project }) {
  const update = useUpdateProject();
  const remove = useDeleteProject();
  const confirmDelete = () => {
    if (window.confirm(`Delete "${project.name}"? This cannot be undone.`)) remove.mutate(project.id);
  };

  return (
    <Card className="group flex flex-col gap-3 p-4 transition-colors hover:bg-muted/40">
      <div className="flex items-start justify-between gap-2">
        <Link to={`/projects/${project.id}`} className="font-medium hover:underline">
          {project.name}
        </Link>
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={project.starred}
          aria-label={project.starred ? "Unstar project" : "Star project"}
          onClick={() => update.mutate({ id: project.id, patch: { starred: !project.starred } })}
        >
          {project.starred ? "★" : "☆"}
        </Button>
      </div>
      {project.description ? <p className="line-clamp-2 text-sm text-muted-foreground">{project.description}</p> : null}
      <div className="mt-auto flex items-center justify-between text-xs text-muted-foreground">
        <span>Edited {timeAgo(project.updatedAt)}</span>
        <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100" onClick={confirmDelete} disabled={remove.isPending}>
          Delete
        </Button>
      </div>
    </Card>
  );
}
