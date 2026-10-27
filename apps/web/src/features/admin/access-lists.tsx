import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateLink, useGuestLinks, useInvite, useInvites, useRevokeLink, useUninvite } from "./queries";

type ListProps = { title: string; field: { label: string; type: string }; pending: boolean; onAdd: (value: string) => void; children: ReactNode };

function AccessList({ title, field, pending, onAdd, children }: ListProps) {
  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    onAdd(String(new FormData(form).get("value")).trim());
    form.reset();
  };
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-xs">
      <h2 className="font-medium">{title}</h2>
      <form onSubmit={add} className="flex gap-2">
        <Input name="value" type={field.type} aria-label={field.label} placeholder={field.label} maxLength={80} required />
        <Button type="submit" variant="brand" disabled={pending}>Add</Button>
      </form>
      <ul className="flex flex-col divide-y divide-border text-sm">{children}</ul>
    </section>
  );
}

const Row = ({ text, action, onAct }: { text: string; action: string; onAct: () => void }) => (
  <li className="flex items-center justify-between gap-2 py-1.5">
    <span className="truncate">{text}</span>
    <Button size="sm" variant="ghost" onClick={onAct}>{action}</Button>
  </li>
);

export function Invites() {
  const { data = [] } = useInvites();
  const invite = useInvite();
  const uninvite = useUninvite();
  return (
    <AccessList title="Invites" field={{ label: "Email address", type: "email" }} pending={invite.isPending} onAdd={(email) => invite.mutate({ email })}>
      {data.map(({ email, tier }) => <Row key={email} text={`${email} (${tier})`} action="Remove" onAct={() => uninvite.mutate(email)} />)}
    </AccessList>
  );
}

export function GuestLinks() {
  const { data = [] } = useGuestLinks();
  const [now] = useState(() => Date.now());
  const create = useCreateLink();
  const revoke = useRevokeLink();
  const live = data.filter(({ expiresAt }) => Date.parse(expiresAt) > now);
  return (
    <AccessList title="Guest links" field={{ label: "Label", type: "text" }} pending={create.isPending} onAdd={(label) => create.mutate({ label, steps: 150, hours: 72, uses: 5, days: 7 })}>
      {create.data ? <li className="break-all py-1.5">Copy it now, it is shown once: <code>{create.data.url}</code></li> : null}
      {live.map(({ id, label, uses, maxUses }) => <Row key={id} text={`${label}, ${uses} of ${maxUses} used`} action="Revoke" onAct={() => revoke.mutate(id)} />)}
    </AccessList>
  );
}
