import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { OwnKeyState } from "@/lib/api/types";
import { timeAgo } from "@/lib/time";

type KeyFormProps = {
  state: OwnKeyState;
  pending: boolean;
  error: string | null;
  onSave: (apiKey: string, saved: () => void) => void;
  onRemove: () => void;
};

const looksLikeKey = (value: string) => /^sk-ant-[A-Za-z0-9_-]{13,}$/.test(value.trim());

export function KeyForm({ state, pending, error, onSave, onRemove }: KeyFormProps) {
  const [apiKey, setApiKey] = useState("");
  if (!state.available) return <p className="text-sm text-muted-foreground">This server is not set up to store keys.</p>;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (looksLikeKey(apiKey)) onSave(apiKey.trim(), () => setApiKey(""));
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {state.key ? (
        <div className="flex items-center justify-between rounded-md border border-border p-3 text-sm">
          <span>
            Key ending in <code>{state.key.hint}</code>, saved {timeAgo(state.key.savedAt)}
          </span>
          <Button variant="outline" size="sm" disabled={pending} onClick={onRemove}>
            Remove
          </Button>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="own-key">{state.key ? "Replace the key" : "Anthropic API key"}</Label>
        <Input id="own-key" type="password" autoComplete="off" spellCheck={false} placeholder="sk-ant-…" value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="brand" className="self-start" disabled={pending || !looksLikeKey(apiKey)}>
        {pending ? "Checking…" : "Save key"}
      </Button>
    </form>
  );
}
