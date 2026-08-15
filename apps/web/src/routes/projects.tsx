import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";
import { ProjectCard } from "@/features/projects/project-card";
import { useProjects } from "@/features/projects/queries";

export function ProjectsPage() {
  const { data: projects, isPending, error } = useProjects();
  const sorted = [...(projects ?? [])].sort((a, b) => Number(b.starred) - Number(a.starred));

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Your projects</h1>
        <Link to="/" className={buttonVariants({ size: "sm" })}>
          New project
        </Link>
      </div>
      {isPending ? <p className="text-sm text-muted-foreground">Loading projects…</p> : null}
      {error ? <p className="text-sm text-destructive">{error.message}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>
    </section>
  );
}
