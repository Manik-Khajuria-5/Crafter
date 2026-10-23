import { ArrowUp, Square } from "lucide-react";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type ComposerProps = {
  busy: boolean;
  placeholder: string;
  sending: boolean;
  stopping: boolean;
  error: string | null;
  onSend: (prompt: string) => Promise<unknown>;
  onStop: () => void;
};

export function Composer({ busy, placeholder, sending, stopping, error, onSend, onStop }: ComposerProps) {
  const [prompt, setPrompt] = useState("");
  const canSend = prompt.trim().length > 0 && !busy && !sending;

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
    <form onSubmit={(event) => void send(event).catch(() => undefined)} className="m-3 flex flex-col gap-1 rounded-xl border border-border bg-card p-2 shadow-xs transition focus-within:border-ring">
      {error ? (
        <p role="alert" className="px-2 pt-1 text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <Textarea
        aria-label="Follow-up prompt"
        value={prompt}
        onChange={(event) => setPrompt(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        rows={2}
        className="border-0 px-2 py-1 focus-visible:ring-0"
      />
      <div className="flex justify-end gap-2">
        {busy ? (
          <Button variant="outline" size="sm" onClick={onStop} disabled={stopping}>
            <Square aria-hidden className="fill-current" />
            {stopping ? "Stopping…" : "Stop"}
          </Button>
        ) : null}
        <Button type="submit" variant="brand" size="sm" disabled={!canSend}>
          {sending ? "Sending…" : "Send"}
          <ArrowUp aria-hidden />
        </Button>
      </div>
    </form>
  );
}
