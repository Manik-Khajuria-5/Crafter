import { Check, ChevronRight, LoaderCircle, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { describeTool } from "./describe";

export type ToolCall = { callId: string; name: string; input: unknown; ok?: boolean; output?: string };

export function ToolCard({ call }: { call: ToolCall }) {
  const done = call.ok !== undefined;
  const Mark = !done ? LoaderCircle : call.ok ? Check : X;
  return (
    <details className="group rounded-lg border border-border bg-card text-xs">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 font-mono">
        <Mark aria-hidden className={cn("size-3.5 shrink-0", !done ? "animate-spin text-brand" : call.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive")} />
        <span className="truncate">{describeTool(call.name, call.input, done)}</span>
        {call.output ? <ChevronRight aria-hidden className="ml-auto size-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" /> : null}
      </summary>
      {call.output ? (
        <pre className="max-h-48 overflow-auto border-t border-border bg-muted/50 px-3 py-2 whitespace-pre-wrap">{call.output}</pre>
      ) : null}
    </details>
  );
}
