import type { RunFeed } from "@/features/run/events-reducer";
import { PauseBanner } from "@/features/run/pause-banner";
import { useContinueRun } from "@/features/run/queries";
import { DesignPicker } from "./design-picker";
import { pendingDesigns } from "./mockup";

export function DesignSelection({ feed }: { feed: RunFeed }) {
  const pending = pendingDesigns(feed);
  const resume = useContinueRun();
  if (!pending || !feed.runId) return null;
  const { runId } = feed;

  return (
    <PauseBanner key={pending.eventId} text="Crafter drew a few designs for you." action="Pick a design" label="Design mockups" className="max-w-6xl">
      <DesignPicker
        runId={runId}
        variants={pending.variants}
        sending={resume.isPending}
        error={resume.error?.message ?? null}
        onPick={(designId) => resume.mutate({ runId, ...(designId ? { designId } : {}) })}
      />
    </PauseBanner>
  );
}
