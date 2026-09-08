import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { RunFeed } from "@/features/run/events-reducer";
import { useContinueRun } from "@/features/run/queries";
import { pendingQuestions } from "./pending";
import { QuestionsForm } from "./questions-form";

export function Clarification({ feed }: { feed: RunFeed }) {
  const pending = pendingQuestions(feed);
  const [dismissed, setDismissed] = useState<number | null>(null);
  const resume = useContinueRun();
  if (!pending || !feed.runId) return null;
  const { runId } = feed;
  const open = dismissed !== pending.eventId;

  return (
    <div className="flex items-center justify-between gap-3 border-t border-border bg-amber-500/10 px-4 py-2 text-sm">
      <span>Crafter needs a few answers before it builds.</span>
      <Button size="sm" onClick={() => setDismissed(null)}>
        Answer
      </Button>
      <Dialog open={open} label="Clarifying questions" onClose={() => setDismissed(pending.eventId)}>
        <QuestionsForm
          key={pending.eventId}
          questions={pending.questions}
          sending={resume.isPending}
          error={resume.error?.message ?? null}
          onSubmit={(answers) => resume.mutate({ runId, answers })}
        />
      </Dialog>
    </div>
  );
}
