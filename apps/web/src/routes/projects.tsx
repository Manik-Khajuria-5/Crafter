import { Link } from "react-router";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { buttonVariants } from "@/components/ui/button";
import { ProjectCard } from "@/features/projects/project-card";
import { useProjects } from "@/features/projects/queries";

export function ProjectsPage() {
  const { data: projects, isPending, error, refetch } = useProjects();
  const sorted = [...(projects ?? [])].sort((a, b) => Number(b.starred) - Number(a.starred));

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Your projects</h1>
        <Link to="/" className={buttonVariants({ size: "sm" })}>
          New project
        </Link>
      </div>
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>
    </section>
  );
}
