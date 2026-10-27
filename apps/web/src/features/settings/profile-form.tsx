import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Settings } from "@/lib/api/types";
import { useUpdateSettings } from "./queries";

export function ProfileForm({ profile }: { profile: Settings["profile"] }) {
  const [name, setName] = useState(profile.name);
  const update = useUpdateSettings();
  const changed = name.trim() !== profile.name && name.trim().length > 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (changed) update.mutate({ name: name.trim() });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="settings-name">Name</Label>
        <Input id="settings-name" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="settings-email">Email</Label>
        <Input id="settings-email" value={profile.email} disabled readOnly />
      </div>
      <Button type="submit" variant="brand" className="self-start" disabled={!changed || update.isPending}>
        {update.isPending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
