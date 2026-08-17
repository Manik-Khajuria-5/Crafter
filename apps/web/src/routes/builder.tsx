import { useParams } from "react-router";
import { BuilderLayout } from "@/features/builder/builder-layout";
import { StatusBadge } from "@/features/builder/status-badge";
import { useBuilder } from "@/features/builder/use-builder";

export function BuilderPage() {
  const { projectId = "" } = useParams();
  const { project, feed, latest, previewUrl } = useBuilder(projectId);

  return (
    <BuilderLayout
      header={
        <>
          <h1 className="truncate text-sm font-semibold">{project.data?.name ?? "Loading…"}</h1>
          {latest ? <StatusBadge status={feed.status} /> : null}
        </>
      }
      chat={<div className="flex-1 overflow-y-auto p-4 text-sm text-muted-foreground">{latest?.prompt}</div>}
      preview={
        previewUrl ? (
          <iframe title="Preview" src={previewUrl} className="h-full w-full border-0 bg-white" />
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">The preview appears here.</div>
        )
      }
    />
  );
}
