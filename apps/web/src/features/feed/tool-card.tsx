import { cn } from "@/lib/cn";
import { describeTool } from "./describe";

export type ToolCall = { callId: string; name: string; input: unknown; ok?: boolean; output?: string };

export function ToolCard({ call }: { call: ToolCall }) {
  const done = call.ok !== undefined;
  const mark = !done ? "…" : call.ok ? "✓" : "✕";
  return (
    <details className="group rounded-md border border-border text-xs">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-1.5 font-mono">
        <span className={cn("w-3 text-center", call.ok === false && "text-destructive", !done && "animate-pulse")}>{mark}</span>
        <span className="truncate">{describeTool(call.name, call.input, done)}</span>
      </summary>
      {call.output ? (
        <pre className="max-h-48 overflow-auto border-t border-border bg-muted/50 px-3 py-2 whitespace-pre-wrap">{call.output}</pre>
      ) : null}
    </details>
  );
}
