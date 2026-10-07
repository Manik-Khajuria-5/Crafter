import { AccessGate, useAccess } from "@/features/access";
import type { Builder } from "@/features/builder";
import { Clarification } from "@/features/clarify";
import { DesignSelection } from "@/features/designs";
import { StatusLine } from "@/features/feed/status-line";
import { useSendPrompt, useStopRun } from "@/features/run/queries";
import { useShortcuts } from "@/lib/shortcuts";
import { ChatTranscript } from "./chat-transcript";
import { Composer } from "./composer";
import { buildTranscript } from "./transcript";

export function ChatPanel({ projectId, builder }: { projectId: string; builder: Builder }) {
  const { runs, latest, feed, phase } = builder;
  const send = useSendPrompt(projectId);
  const stop = useStopRun();
  const stoppable = phase.running || phase.waiting;
  const access = useAccess();
  const error = send.error?.message ?? null;
  const stopRun = () => {
    if (stoppable && latest && !stop.isPending) stop.mutate(latest.id);
  };
  useShortcuts({ "mod+.": stopRun });

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ChatTranscript entries={buildTranscript(runs.data ?? [], feed)} />
      </div>
      <StatusLine feed={feed} />
      <Clarification feed={feed} />
      <DesignSelection feed={feed} />
      <AccessGate access={access.data} busy={stoppable}>
        <Composer
          busy={stoppable}
          placeholder={phase.composerHint}
          sending={send.isPending}
          stopping={stop.isPending}
          error={error}
          onSend={(prompt) => send.mutateAsync(prompt)}
          onStop={stopRun}
        />
      </AccessGate>
    </>
  );
}
