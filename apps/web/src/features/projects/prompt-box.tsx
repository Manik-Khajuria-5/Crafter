import { ArrowUp } from "lucide-react";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { isMac } from "@/lib/shortcuts";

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
    <form onSubmit={submit} className="flex w-full flex-col gap-2 rounded-2xl border border-border bg-card p-3 text-left shadow-float transition focus-within:border-ring">
      <Textarea
        aria-label="Prompt"
        autoFocus={autoFocus}
        value={prompt}
        onChange={(event) => setPrompt(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        rows={3}
        className="border-0 px-2 text-base focus-visible:ring-0"
      />
      <div className="flex items-center justify-between pl-2">
        <span className="text-xs text-muted-foreground">
          <span className="max-sm:hidden">{isMac() ? "⌘" : "Ctrl+"}Enter to build</span>
        </span>
        <Button type="submit" variant="brand" disabled={!ready}>
          {pending ? "Starting…" : submitLabel}
          <ArrowUp aria-hidden />
        </Button>
      </div>
    </form>
  );
}
