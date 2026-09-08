import type { Builder } from "@/features/builder";
import { Clarification } from "@/features/clarify";
import { StatusLine } from "@/features/feed/status-line";
import { useSendPrompt, useStopRun } from "@/features/run/queries";
import { useShortcuts } from "@/lib/shortcuts";
import { ChatTranscript } from "./chat-transcript";
import { Composer } from "./composer";
import { buildTranscript } from "./transcript";

export function ChatPanel({ projectId, builder }: { projectId: string; builder: Builder }) {
  const { runs, latest, feed } = builder;
  const send = useSendPrompt(projectId);
  const stop = useStopRun();
  const running = latest !== null && feed.status === "IN_PROGRESS" && !feed.ended;
  const error = send.error?.message ?? null;
  const stopRun = () => {
    if (running && latest && !stop.isPending) stop.mutate(latest.id);
  };
  useShortcuts({ "mod+.": stopRun });

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ChatTranscript entries={buildTranscript(runs.data ?? [], feed)} />
      </div>
      <StatusLine feed={feed} />
      <Clarification feed={feed} />
      <Composer
        running={running}
        sending={send.isPending}
        stopping={stop.isPending}
        error={error}
        onSend={(prompt) => send.mutateAsync(prompt)}
        onStop={stopRun}
      />
    </>
  );
}
