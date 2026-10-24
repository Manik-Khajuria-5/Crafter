import type { FormEvent, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { googleSignIn } from "@/lib/auth";

type AuthCardProps = {
  title: string;
  description: string;
  submitLabel: string;
  pending: boolean;
  error: string | null;
  onSubmit: (form: FormData) => void;
  footer: ReactNode;
  children: ReactNode;
};

export function AuthCard({ title, description, submitLabel, pending, error, onSubmit, footer, children }: AuthCardProps) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(new FormData(event.currentTarget));
  };

  return (
    <section className="relative isolate flex flex-1 items-center justify-center px-4 py-12">
      <div aria-hidden className="sky absolute inset-0 -z-10" />
      <Card className="rise w-full max-w-sm rounded-2xl shadow-float">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Button variant="outline" onClick={() => void googleSignIn()} disabled={pending}>
            Continue with Google
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or</div>
          <form onSubmit={submit} className="flex flex-col gap-4">
            {children}
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <Button type="submit" variant="brand" disabled={pending}>
              {pending ? "Please wait…" : submitLabel}
            </Button>
          </form>
          <p className="text-center text-sm text-muted-foreground">{footer}</p>
        </CardContent>
      </Card>
    </section>
  );
}

type FieldProps = { label: string; name: string; type: string; autoComplete: string; minLength?: number; defaultValue?: string };

export function Field({ label, ...props }: FieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={props.name}>{label}</Label>
      <Input id={props.name} required {...props} />
    </div>
  );
}
