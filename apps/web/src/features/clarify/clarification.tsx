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
  const { banner, label, title, hint } = pending.copy;

  return (
    <PauseBanner key={pending.eventId} text={banner} action="Answer" label={label}>
      <QuestionsForm
        title={title}
        hint={hint}
        questions={pending.questions}
        sending={resume.isPending}
        error={resume.error?.message ?? null}
        onSubmit={(answers) => resume.mutate({ runId, answers })}
      />
    </PauseBanner>
  );
}
