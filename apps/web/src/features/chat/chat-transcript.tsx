import { useEffect, useRef } from "react";
import { Markdown } from "@/components/markdown";
import { ToolCard } from "@/features/feed/tool-card";
import { cn } from "@/lib/cn";
import type { TranscriptEntry } from "./transcript";

function Entry({ entry }: { entry: TranscriptEntry }) {
  if (entry.role === "user") {
    return <div className="ml-8 self-end rounded-2xl rounded-br-md bg-muted px-4 py-2.5 text-sm whitespace-pre-wrap">{entry.text}</div>;
  }
  if (entry.role === "tool") return <ToolCard call={entry.call} />;
  if (entry.role === "error") {
    return (
      <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
        {entry.text}
      </div>
    );
  }
  return <Markdown text={entry.text} className={cn(entry.streaming && "after:animate-pulse after:content-['▍']")} />;
}

export function ChatTranscript({ entries }: { entries: TranscriptEntry[] }) {
  const end = useRef<HTMLDivElement>(null);
  const last = entries.at(-1);

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" });
  }, [entries.length, last]);

  if (entries.length === 0) {
    return <p className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">Describe what to build or change below.</p>;
  }

  return (
    <div className="flex flex-col gap-4 px-4 py-5" aria-live="polite">
      {entries.map((entry) => (
        <Entry key={entry.key} entry={entry} />
      ))}
      <div ref={end} />
    </div>
  );
}
