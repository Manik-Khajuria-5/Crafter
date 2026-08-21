import { useState } from "react";
import { ErrorState, LoadingState } from "@/components/states";
import { CodeViewer } from "./code-viewer";
import { FileTree } from "./file-tree";
import { useFiles } from "./queries";
import { buildTree } from "./tree";

export function CodePanel({ projectId }: { projectId: string }) {
  const files = useFiles(projectId);
  const [selected, setSelected] = useState<string | null>(null);

  if (files.isPending) return <LoadingState label="Loading files…" />;
  if (files.error) return <ErrorState title="Files are not available" error={files.error} onRetry={() => void files.refetch()} />;

  return (
    <div className="flex min-h-0 flex-1">
      <div className="w-56 shrink-0 overflow-y-auto border-r border-border">
        <FileTree nodes={buildTree(files.data)} selected={selected} onSelect={setSelected} />
      </div>
      {selected ? (
        <CodeViewer key={selected} projectId={projectId} path={selected} />
      ) : (
        <div className="flex min-w-0 flex-1 items-center justify-center text-sm text-muted-foreground">Pick a file to view it.</div>
      )}
    </div>
  );
}
