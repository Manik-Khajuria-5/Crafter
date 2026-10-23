import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { usePreviewStatus, useRestartPreview } from "./queries";

type TroublePanelProps = { projectId: string; buildErrors: string[]; busy: boolean; onRestarted: () => void; onClose: () => void };

export function TroublePanel({ projectId, buildErrors, busy, onRestarted, onClose }: TroublePanelProps) {
  const status = usePreviewStatus(projectId, true);
  const restart = useRestartPreview(projectId, onRestarted);
  const running = status.data?.running;

  return (
    <section aria-label="Preview trouble" className="flex max-h-[45%] shrink-0 flex-col gap-3 overflow-y-auto border-t border-border p-3 text-sm">
      <div className="flex items-center gap-2">
        <span className={cn("size-2 rounded-full", running === undefined ? "bg-muted-foreground" : running ? "bg-emerald-500" : "bg-red-500")} />
        <span className="font-medium">
          {status.isPending ? "Checking the dev server…" : running ? "Dev server is running" : "Dev server is not answering"}
        </span>
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" onClick={() => void status.refetch()} disabled={status.isFetching}>
            Check again
          </Button>
          <Button size="sm" onClick={() => restart.mutate()} disabled={restart.isPending || busy} title={busy ? "Wait for the build to finish" : undefined}>
            {restart.isPending ? "Restarting…" : "Restart preview"}
          </Button>
          <Button size="icon" variant="ghost" onClick={onClose} aria-label="Close trouble panel">
            <X aria-hidden />
          </Button>
        </div>
      </div>
      {buildErrors.length > 0 ? (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-medium text-destructive">Build errors</h3>
          {buildErrors.map((error, index) => (
            <pre key={index} className="rounded bg-destructive/10 p-2 font-mono text-xs whitespace-pre-wrap">
              {error}
            </pre>
          ))}
        </div>
      ) : null}
      {status.error ? <p className="text-xs text-destructive">{status.error.message}</p> : null}
      {status.data?.log ? (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-medium text-muted-foreground">Dev server log</h3>
          <pre className="max-h-48 overflow-auto rounded bg-muted p-2 font-mono text-xs whitespace-pre-wrap">{status.data.log}</pre>
        </div>
      ) : null}
    </section>
  );
}
