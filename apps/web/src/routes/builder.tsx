import { useParams } from "react-router";
import { ChatTranscript } from "@/features/chat/chat-transcript";
import { buildTranscript } from "@/features/chat/transcript";
import { StatusLine } from "@/features/feed/status-line";
import { BuilderLayout } from "@/features/builder/builder-layout";
import { StatusBadge } from "@/features/builder/status-badge";
import { useBuilder } from "@/features/builder/use-builder";

export function BuilderPage() {
  const { projectId = "" } = useParams();
  const { project, runs, feed, latest, previewUrl } = useBuilder(projectId);
  const transcript = buildTranscript(runs.data ?? [], feed);

  return (
    <BuilderLayout
      header={
        <>
          <h1 className="truncate text-sm font-semibold">{project.data?.name ?? "Loading…"}</h1>
          {latest ? <StatusBadge status={feed.status} /> : null}
        </>
      }
      chat={
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ChatTranscript entries={transcript} />
        </div>
      }
      status={<StatusLine feed={feed} />}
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
