import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type ComposerProps = {
  running: boolean;
  sending: boolean;
  stopping: boolean;
  error: string | null;
  onSend: (prompt: string) => Promise<unknown>;
  onStop: () => void;
};

export function Composer({ running, sending, stopping, error, onSend, onStop }: ComposerProps) {
  const [prompt, setPrompt] = useState("");
  const canSend = prompt.trim().length > 0 && !running && !sending;

  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSend) return;
    await onSend(prompt.trim());
    setPrompt("");
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void send().catch(() => undefined);
  };

  return (
    <form onSubmit={(event) => void send(event).catch(() => undefined)} className="flex flex-col gap-2 border-t border-border p-3">
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <Textarea
        aria-label="Follow-up prompt"
        value={prompt}
        onChange={(event) => setPrompt(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={running ? "Crafter is working…" : "Ask for a change…"}
        rows={2}
      />
      <div className="flex justify-end gap-2">
        {running ? (
          <Button variant="outline" size="sm" onClick={onStop} disabled={stopping}>
            {stopping ? "Stopping…" : "Stop"}
          </Button>
        ) : null}
        <Button type="submit" size="sm" disabled={!canSend}>
          {sending ? "Sending…" : "Send"}
        </Button>
      </div>
    </form>
  );
}
