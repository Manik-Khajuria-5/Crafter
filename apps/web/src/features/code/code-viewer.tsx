import { useQuery } from "@tanstack/react-query";
import { ErrorState, LoadingState } from "@/components/states";
import { highlight } from "./highlight";
import { useFileContent } from "./queries";

export function CodeViewer({ projectId, path }: { projectId: string; path: string }) {
  const content = useFileContent(projectId, path);
  const html = useQuery({
    queryKey: ["highlight", path, content.data],
    queryFn: () => highlight(content.data ?? "", path),
    enabled: content.data !== undefined,
    staleTime: Infinity,
  });

  if (content.isPending) return <LoadingState label={`Opening ${path}…`} />;
  if (content.error) return <ErrorState title="Could not open the file" error={content.error} onRetry={() => void content.refetch()} />;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex h-8 shrink-0 items-center border-b border-border px-3 font-mono text-xs text-muted-foreground">{path}</div>
      <div className="code-view min-h-0 flex-1 overflow-auto text-xs">
        {html.data ? (
          <div dangerouslySetInnerHTML={{ __html: html.data }} />
        ) : (
          <pre className="p-4 font-mono">{content.data}</pre>
        )}
      </div>
    </div>
  );
}
