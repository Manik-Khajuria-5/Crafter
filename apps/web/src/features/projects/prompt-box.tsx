import { Rocket } from "lucide-react";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { isMac } from "@/lib/shortcuts";
import { PromptHelpers } from "./prompt-helpers";

export const FREE_STEPS = 150;

type PromptBoxProps = {
  initial?: string;
  autoFocus?: boolean;
  visitor?: boolean;
  pending: boolean;
  placeholder: string;
  submitLabel: string;
  onSubmit: (prompt: string) => void;
};

export function PromptBox({ initial = "", autoFocus = false, visitor = false, pending, placeholder, submitLabel, onSubmit }: PromptBoxProps) {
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
    <form onSubmit={submit} className="w-full rounded-3xl border border-border bg-card/50 p-2 text-left shadow-float">
      <div className="overflow-hidden rounded-2xl border border-border bg-card transition focus-within:border-ring">
        <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/40 px-3 py-2">
          <span aria-hidden className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground max-sm:hidden">
            Prompt
          </span>
          <PromptHelpers prompt={prompt} onChange={setPrompt} />
        </div>
        <Textarea
          aria-label="Prompt"
          autoFocus={autoFocus}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          rows={3}
          className="rounded-none border-0 px-4 py-3 text-base focus-visible:ring-0"
        />
        <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/40 py-2 pr-2 pl-3">
          <span className="text-xs text-muted-foreground">
            <span className="max-sm:hidden">
              <kbd className="mr-1.5 rounded-md border border-border bg-card px-1.5 py-1 font-sans">{isMac() ? "⌘" : "Ctrl"} + Enter</kbd>
              to build
            </span>
            {visitor ? (
              <>
                <span className="max-sm:hidden"> · </span>
                {FREE_STEPS} free build steps
              </>
            ) : null}
          </span>
          <Button type="submit" variant="brand" disabled={!ready}>
            {pending ? "Starting…" : submitLabel}
            <Rocket aria-hidden />
          </Button>
        </div>
      </div>
    </form>
  );
}
