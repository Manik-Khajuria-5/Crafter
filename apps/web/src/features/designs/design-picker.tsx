import { useState } from "react";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { DesignChoice } from "./mockup";
import { lockedDown } from "./mockup";
import { useDesign } from "./queries";

type DesignPickerProps = {
  runId: string;
  variants: DesignChoice["variants"];
  sending: boolean;
  error: string | null;
  onPick: (designId?: string) => void;
};

function Mockup({ runId, id, title }: { runId: string; id: string; title: string }) {
  const design = useDesign(runId, id);
  if (design.isPending) return <LoadingState label="Loading the mockup…" />;
  if (design.error) return <ErrorState title="Could not load this mockup" error={design.error} onRetry={() => void design.refetch()} />;
  return <iframe title={`Mockup: ${title}`} sandbox="" srcDoc={lockedDown(design.data.html)} className="h-full w-full bg-white" />;
}

export function DesignPicker({ runId, variants, sending, error, onPick }: DesignPickerProps) {
  const [chosen, setChosen] = useState(variants[0]!.id);
  const current = variants.find((variant) => variant.id === chosen) ?? variants[0]!;

  return (
    <div className="flex h-[80vh] flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">Pick a design</h2>
        <p className="text-sm text-muted-foreground">These are sketches of the main screen. Crafter builds the real app in the look you choose.</p>
      </div>
      <div role="radiogroup" aria-label="Designs" className="flex flex-wrap gap-2">
        {variants.map(({ id, title }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={id === current.id}
            onClick={() => setChosen(id)}
            className={cn(
              "rounded-full border border-border px-3 py-1 text-sm hover:bg-muted",
              id === current.id && "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
            )}
          >
            {title}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-md border border-border">
        <Mockup key={current.id} runId={runId} id={current.id} title={current.title} />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" disabled={sending} onClick={() => onPick()}>
          Let Crafter decide
        </Button>
        <Button disabled={sending} onClick={() => onPick(current.id)}>
          {sending ? "Sending…" : "Use this design"}
        </Button>
      </div>
    </div>
  );
}
