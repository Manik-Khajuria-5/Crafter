import { useState } from "react";
import { Link } from "react-router";
import { usePageTitle } from "@/app/page-title";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { filterProjects } from "@/features/projects/filter";
import { ProjectCard } from "@/features/projects/project-card";
import { useProjects } from "@/features/projects/queries";

export function ProjectsPage() {
  usePageTitle("Projects");
  const { data: projects, isPending, error, refetch } = useProjects();
  const [query, setQuery] = useState("");
  const [starredOnly, setStarredOnly] = useState(false);
  const shown = filterProjects(projects ?? [], { query, starredOnly });
  const hasProjects = projects !== undefined && projects.length > 0;

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Your projects</h1>
        <Link to="/" className={buttonVariants({ size: "sm" })}>
          New project
        </Link>
      </div>
      {hasProjects ? (
        <div className="flex gap-2">
          <Input type="search" aria-label="Search projects" placeholder="Search projects…" value={query} onChange={(event) => setQuery(event.target.value)} />
          <Button variant="outline" aria-pressed={starredOnly} className="aria-pressed:bg-muted" onClick={() => setStarredOnly((on) => !on)}>
            {starredOnly ? "★" : "☆"} Starred
          </Button>
        </div>
      ) : null}
      {isPending ? <LoadingState label="Loading projects…" /> : null}
      {error ? <ErrorState title="Could not load projects" error={error} onRetry={() => void refetch()} /> : null}
      {projects?.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Describe the app you want and Crafter will build the first version."
          action={
            <Link to="/" className={buttonVariants({ size: "sm" })}>
              Start building
            </Link>
          }
        />
      ) : null}
      {hasProjects && shown.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No project matches your search.</p> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>
    </section>
  );
}
