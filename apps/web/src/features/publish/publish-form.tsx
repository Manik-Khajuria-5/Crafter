import { SITE_NAME_MAX, SITE_NAME_MESSAGES, siteNameProblem } from "@crafter/shared/client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PublicationState } from "@/lib/api/types";
import { publishPhase } from "./phase";

type PublishFormProps = {
  state: PublicationState;
  building: boolean;
  sending: boolean;
  error: string | null;
  onPublish: (slug: string) => void;
  onUnpublish: () => void;
};

export function PublishForm({ state, building, sending, error, onPublish, onUnpublish }: PublishFormProps) {
  const { publication, suggestedSlug } = state;
  const [slug, setSlug] = useState(suggestedSlug);
  const phase = publishPhase(publication);
  const problem = siteNameProblem(slug);
  const busy = sending || phase.pending;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!problem && !busy && !building) onPublish(slug);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">Publish your app</h2>
        <p className="text-sm text-muted-foreground">Anyone with the link can open the published version. Later changes stay private until you publish again.</p>
      </div>
      <p role="status" className="text-sm">
        {phase.label}
        {publication?.url ? (
          <a href={publication.url} target="_blank" rel="noreferrer" className="ml-1 break-all underline">
            {publication.url}
          </a>
        ) : null}
      </p>
      <div className="flex flex-col gap-2">
        <Label htmlFor="site-name">Site name</Label>
        <Input id="site-name" value={slug} maxLength={SITE_NAME_MAX} disabled={busy} aria-invalid={Boolean(problem)} onChange={(event) => setSlug(event.target.value.toLowerCase())} />
        {problem ? <p className="text-xs text-destructive">{SITE_NAME_MESSAGES[problem]}</p> : null}
      </div>
      {building ? <p className="text-sm text-muted-foreground">You can publish when the current build is done.</p> : null}
      {(error ?? phase.error) ? (
        <pre role="alert" className="max-h-40 overflow-auto whitespace-pre-wrap text-xs text-destructive">
          {error ?? phase.error}
        </pre>
      ) : null}
      <div className="flex justify-between gap-2">
        {publication?.url ? (
          <Button variant="outline" disabled={busy || building} onClick={onUnpublish}>
            Take offline
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" variant="brand" disabled={busy || building || Boolean(problem)}>
          {phase.pending ? "Working…" : publication?.url ? "Publish changes" : "Publish"}
        </Button>
      </div>
    </form>
  );
}
