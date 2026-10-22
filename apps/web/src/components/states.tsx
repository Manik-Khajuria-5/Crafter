import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const frame = "flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center";

export function LoadingState({ label = "Loading…", className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn(frame, className)}>
      <span className="size-5 animate-spin rounded-full border-2 border-border border-t-brand" />
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}

type ErrorStateProps = { title?: string; error: unknown; onRetry?: (() => void) | undefined; className?: string };

export function ErrorState({ title = "Something went wrong", error, onRetry, className }: ErrorStateProps) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <div role="alert" className={cn(frame, className)}>
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

type EmptyStateProps = { title: string; description?: string; action?: ReactNode; className?: string };

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn(frame, "rounded-lg border border-dashed border-border bg-card py-16", className)}>
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {description ? <p className="max-w-sm text-sm text-muted-foreground">{description}</p> : null}
      {action}
    </div>
  );
}
