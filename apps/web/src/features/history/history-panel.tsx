import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { useRewind, useVersions } from "./queries";
import { Timeline } from "./timeline";

export function HistoryPanel({ projectId, busy }: { projectId: string; busy: boolean }) {
  const versions = useVersions(projectId);
  const rewind = useRewind(projectId);

  if (versions.isPending) return <LoadingState label="Loading history…" />;
  if (versions.error) return <ErrorState title="Could not load the history" error={versions.error} onRetry={() => void versions.refetch()} />;
  if (versions.data.length === 0) {
    return <EmptyState title="No versions yet" description="Each finished round of a build is saved here." className="m-4" />;
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <p className="border-b border-border px-4 py-2 text-xs text-muted-foreground">
        Going back adds a new version, so nothing in this list is ever lost.
      </p>
      <Timeline versions={versions.data} busy={busy || rewind.isPending} onRewind={(version) => rewind.mutate(version.id)} />
    </div>
  );
}
