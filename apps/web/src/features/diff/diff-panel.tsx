import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import type { RunFeed } from "@/features/run/events-reducer";
import { api } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { parseDiff, type FileDiff } from "./parse";

const LINE_STYLES = {
  hunk: "bg-muted text-muted-foreground",
  add: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  remove: "bg-red-500/10 text-red-700 dark:text-red-300",
  context: "",
};

const SIGNS = { hunk: "", add: "+", remove: "-", context: " " };

function roundsOf(feed: RunFeed): { round: number; sha: string }[] {
  return feed.events.flatMap(({ event }) => (event.type === "round_completed" && event.commitSha ? [{ round: event.round, sha: event.commitSha }] : []));
}

function FileBlock({ file }: { file: FileDiff }) {
  return (
    <details open className="border-b border-border">
      <summary className="flex cursor-pointer items-center gap-2 bg-card px-3 py-2 font-mono text-xs">
        <span className="truncate">{file.path}</span>
        <span className="text-emerald-700 dark:text-emerald-400">+{file.additions}</span>
        <span className="text-red-700 dark:text-red-400">-{file.deletions}</span>
        {file.change !== "modified" ? <span className="text-muted-foreground">{file.change}</span> : null}
      </summary>
      <pre className="overflow-x-auto font-mono text-xs">
        {file.lines.map((line, index) => (
          <div key={index} className={cn("px-3 whitespace-pre", LINE_STYLES[line.kind])}>
            {SIGNS[line.kind]}
            {line.text}
          </div>
        ))}
      </pre>
    </details>
  );
}

export function DiffPanel({ projectId, feed }: { projectId: string; feed: RunFeed }) {
  const rounds = roundsOf(feed);
  const [commit, setCommit] = useState<string>("");
  const diff = useQuery({
    queryKey: ["projects", projectId, "diff", commit],
    queryFn: () => api.files.diff(projectId, commit || undefined),
  });
  const files = diff.data === undefined ? undefined : parseDiff(diff.data);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3 text-xs">
        <label htmlFor="diff-round">Changes in</label>
        <select id="diff-round" value={commit} onChange={(event) => setCommit(event.target.value)} className="rounded-md border border-border bg-card px-2 py-1">
          <option value="">Uncommitted work</option>
          {rounds.map(({ round, sha }) => (
            <option key={sha} value={sha}>
              Round {round + 1} ({sha.slice(0, 7)})
            </option>
          ))}
        </select>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {diff.isPending ? <LoadingState label="Loading changes…" /> : null}
        {diff.error ? <ErrorState title="Changes are not available" error={diff.error} onRetry={() => void diff.refetch()} /> : null}
        {files?.length === 0 ? <EmptyState title="No changes" className="m-4" /> : null}
        {files?.map((file) => <FileBlock key={file.path} file={file} />)}
      </div>
    </div>
  );
}
