import { Star, Trash2 } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Project } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { timeAgo } from "@/lib/time";
import { ProjectCover } from "./project-cover";
import { useDeleteProject, useUpdateProject } from "./queries";

export function ProjectCard({ project }: { project: Project }) {
  const update = useUpdateProject();
  const remove = useDeleteProject();
  const confirmDelete = () => {
    if (window.confirm(`Delete "${project.name}"? This cannot be undone.`)) remove.mutate(project.id);
  };

  return (
    <Card className="group relative flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-float motion-reduce:hover:translate-y-0">
      <ProjectCover name={project.name} />
      <div className="flex flex-1 flex-col gap-1 p-4">
      <div className="flex items-center justify-between gap-2">
        <Link to={`/projects/${project.id}`} className="min-w-0 truncate font-medium outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring">
          {project.name}
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="relative z-10 -mr-2 aria-pressed:text-brand"
          aria-pressed={project.starred}
          aria-label={project.starred ? "Unstar project" : "Star project"}
          onClick={() => update.mutate({ id: project.id, patch: { starred: !project.starred } })}
        >
          <Star aria-hidden className={cn(project.starred && "fill-current")} />
        </Button>
      </div>
      {project.description ? <p className="line-clamp-2 text-sm text-muted-foreground">{project.description}</p> : null}
      <div className="mt-auto flex items-center pt-2 justify-between text-xs text-muted-foreground">
        <span>Edited {timeAgo(project.updatedAt)}</span>
        <Button variant="ghost" size="icon" aria-label="Delete project" title="Delete project" className="relative z-10 -mr-2 hover:text-destructive pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100" onClick={confirmDelete} disabled={remove.isPending}>
          <Trash2 aria-hidden />
        </Button>
      </div>
      </div>
    </Card>
  );
}
