import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Version } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { timeAgo } from "@/lib/time";

type TimelineProps = { versions: Version[]; busy: boolean; onRewind: (version: Version) => void };

const files = (count: number) => `${count} ${count === 1 ? "file" : "files"} changed`;

export function Timeline({ versions, busy, onRewind }: TimelineProps) {
  const [confirming, setConfirming] = useState<string | null>(null);

  const confirm = (version: Version) => {
    setConfirming(null);
    onRewind(version);
  };

  return (
    <ol aria-label="Versions" className="flex flex-col p-4">
      {versions.map((version, index) => (
        <li key={version.id} className="relative flex gap-3 border-l border-border pb-5 pl-5 last:pb-0">
          <span className={cn("absolute top-1.5 -left-1 size-2 rounded-full", index === 0 ? "bg-emerald-500" : "bg-muted-foreground")} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              Version {version.version}
              {index === 0 ? <span className="ml-2 text-xs font-normal text-emerald-600 dark:text-emerald-400">Current</span> : null}
            </p>
            {version.summary ? <p className="line-clamp-2 text-sm text-muted-foreground">{version.summary}</p> : null}
            <p className="text-xs text-muted-foreground">
              {timeAgo(version.createdAt)} · {files(version.filesChanged)}
              {version.status === "FAILED" ? " · backup failed" : null}
            </p>
          </div>
          {index === 0 ? null : confirming === version.id ? (
            <div className="flex shrink-0 gap-2">
              <Button size="sm" disabled={busy} onClick={() => confirm(version)}>
                Confirm
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              aria-label={`Go back to version ${version.version}`}
              onClick={() => setConfirming(version.id)}
            >
              Go back
            </Button>
          )}
        </li>
      ))}
    </ol>
  );
}
