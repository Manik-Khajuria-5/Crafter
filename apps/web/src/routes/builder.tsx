import { useParams } from "react-router";
import { BuilderLayout } from "@/features/builder/builder-layout";
import { StatusBadge } from "@/features/builder/status-badge";
import { useBuilder } from "@/features/builder/use-builder";
import { ChatPanel } from "@/features/chat/chat-panel";
import { PreviewPanel } from "@/features/preview/preview-panel";

export function BuilderPage() {
  const { projectId = "" } = useParams();
  const builder = useBuilder(projectId);
  const { project, feed, latest, previewUrl } = builder;

  return (
    <BuilderLayout
      header={
        <>
          <h1 className="truncate text-sm font-semibold">{project.data?.name ?? "Loading…"}</h1>
          {latest ? <StatusBadge status={feed.status} /> : null}
        </>
      }
      chat={<ChatPanel projectId={projectId} builder={builder} />}
      preview={<PreviewPanel url={previewUrl} building={feed.status === "IN_PROGRESS"} />}
    />
  );
}
