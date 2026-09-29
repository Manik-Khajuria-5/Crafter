import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type PromptBoxProps = {
  initial?: string;
  autoFocus?: boolean;
  pending: boolean;
  placeholder: string;
  submitLabel: string;
  onSubmit: (prompt: string) => void;
};

export function PromptBox({ initial = "", autoFocus = false, pending, placeholder, submitLabel, onSubmit }: PromptBoxProps) {
  const [prompt, setPrompt] = useState(initial);
  const ready = prompt.trim().length > 0 && !pending;

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (ready) onSubmit(prompt.trim());
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) submit();
  };

  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-2 rounded-lg border border-border p-2 shadow-sm">
      <Textarea
        aria-label="Prompt"
        autoFocus={autoFocus}
        value={prompt}
        onChange={(event) => setPrompt(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        rows={4}
        className="border-0 focus-visible:ring-0"
      />
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={!ready}>
          {pending ? "Starting…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
