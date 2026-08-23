import { useState } from "react";
import { useParams } from "react-router";
import { ErrorState, LoadingState } from "@/components/states";
import { ApiError } from "@/lib/api/client";
import { useShortcuts } from "@/lib/shortcuts";
import { BuilderLayout } from "@/features/builder/builder-layout";
import { StatusBadge } from "@/features/builder/status-badge";
import { useBuilder } from "@/features/builder/use-builder";
import { TABS, WorkspaceTabs, type WorkspaceTab } from "@/features/builder/workspace-tabs";
import { CodePanel } from "@/features/code/code-panel";
import { DiffPanel } from "@/features/diff/diff-panel";
import { ChatPanel } from "@/features/chat/chat-panel";
import { PreviewPanel } from "@/features/preview/preview-panel";

export function BuilderPage() {
  const { projectId = "" } = useParams();
  const builder = useBuilder(projectId);
  const { project, feed, latest, previewUrl } = builder;
  const [tab, setTab] = useState<WorkspaceTab>("preview");
  useShortcuts(Object.fromEntries(TABS.map(({ id, shortcut }) => [shortcut, () => setTab(id)])));
  if (project.isPending) return <LoadingState label="Opening project…" />;
  if (project.error) {
    const missing = project.error instanceof ApiError && project.error.status === 404;
    return <ErrorState title={missing ? "Project not found" : "Could not open the project"} error={project.error} onRetry={missing ? undefined : () => void project.refetch()} />;
  }

  return (
    <BuilderLayout
      header={
        <>
          <h1 className="truncate text-sm font-semibold">{project.data.name}</h1>
          {latest ? <StatusBadge status={feed.status} /> : null}
        </>
      }
      chat={<ChatPanel projectId={projectId} builder={builder} />}
      preview={
        <WorkspaceTabs tab={tab} onChange={setTab}>
          {tab === "code" ? (
              <CodePanel projectId={projectId} />
            ) : tab === "changes" ? (
              <DiffPanel projectId={projectId} feed={feed} />
            ) : (
              <PreviewPanel projectId={projectId} url={previewUrl} building={feed.status === "IN_PROGRESS"} buildErrors={builder.buildErrors} />
            )}
        </WorkspaceTabs>
      }
    />
  );
}
