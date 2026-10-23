import { useParams } from "react-router";
import { ErrorState, LoadingState } from "@/components/states";
import { ChatPanel } from "@/features/chat";
import { ApiError } from "@/lib/api/client";
import { BuilderBar } from "./builder-bar";
import { BuilderHeader } from "./builder-header";
import { BuilderLayout } from "./builder-layout";
import { useBuilder } from "./use-builder";
import { WorkspaceView } from "./workspace-view";

export function BuilderPage() {
  const { projectId = "" } = useParams();
  const builder = useBuilder(projectId);
  const { project } = builder;

  if (project.isPending) {
    return (
      <>
        <BuilderBar />
        <LoadingState label="Opening project…" />
      </>
    );
  }
  if (project.error) {
    const missing = project.error instanceof ApiError && project.error.status === 404;
    const retry = missing ? undefined : () => void project.refetch();
    return (
      <>
        <BuilderBar />
        <ErrorState title={missing ? "Project not found" : "Could not open the project"} error={project.error} onRetry={retry} />
      </>
    );
  }

  return (
    <BuilderLayout
      header={<BuilderHeader projectId={projectId} name={project.data.name} builder={builder} />}
      chat={<ChatPanel projectId={projectId} builder={builder} />}
      preview={<WorkspaceView projectId={projectId} builder={builder} />}
    />
  );
}
