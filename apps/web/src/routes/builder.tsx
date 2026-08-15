import { useParams } from "react-router";
import { useProject } from "@/features/projects/queries";

export function BuilderPage() {
  const { projectId = "" } = useParams();
  const { data: project } = useProject(projectId);
  return (
    <section className="px-4 py-6">
      <h1 className="text-lg font-semibold">{project?.name ?? "Loading…"}</h1>
    </section>
  );
}
