import type { Builder } from "@/features/builder/use-builder";
import { StatusLine } from "@/features/feed/status-line";
import { useSendPrompt, useStopRun } from "@/features/run/queries";
import { ChatTranscript } from "./chat-transcript";
import { Composer } from "./composer";
import { buildTranscript } from "./transcript";

export function ChatPanel({ projectId, builder }: { projectId: string; builder: Builder }) {
  const { runs, latest, feed } = builder;
  const send = useSendPrompt(projectId);
  const stop = useStopRun();
  const running = latest !== null && feed.status === "IN_PROGRESS" && !feed.ended;
  const error = send.error?.message ?? stop.error?.message ?? null;

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ChatTranscript entries={buildTranscript(runs.data ?? [], feed)} />
      </div>
      <StatusLine feed={feed} />
      <Composer
        running={running}
        sending={send.isPending}
        stopping={stop.isPending}
        error={error}
        onSend={(prompt) => send.mutateAsync(prompt)}
        onStop={() => latest && stop.mutate(latest.id)}
      />
    </>
  );
}
