import type { RunFeed } from "@/features/run/events-reducer";
import { PauseBanner } from "@/features/run/pause-banner";
import { useContinueRun } from "@/features/run/queries";
import { pendingQuestions } from "./pending";
import { QuestionsForm } from "./questions-form";

export function Clarification({ feed }: { feed: RunFeed }) {
  const pending = pendingQuestions(feed);
  const resume = useContinueRun();
  if (!pending || !feed.runId) return null;
  const { runId } = feed;

  return (
    <PauseBanner key={pending.eventId} text="Crafter needs a few answers before it builds." action="Answer" label="Clarifying questions">
      <QuestionsForm
        questions={pending.questions}
        sending={resume.isPending}
        error={resume.error?.message ?? null}
        onSubmit={(answers) => resume.mutate({ runId, answers })}
      />
    </PauseBanner>
  );
}
