import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api/client";
import { Field } from "./auth-card";

export function JoinPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") ?? "";
  const join = useMutation({
    mutationFn: (email: string) => api.access.joinAsGuest(token, email),
    meta: { inlineError: true },
    onSuccess: (_, email) => navigate(`/sign-up?email=${encodeURIComponent(email)}`, { replace: true }),
  });

  return (
    <section className="relative isolate flex flex-1 items-center justify-center px-4 py-12">
      <div aria-hidden className="sky absolute inset-0 -z-10" />
      <Card className="rise w-full max-w-sm rounded-2xl shadow-float">
        <CardHeader>
          <CardTitle>You have a guest pass</CardTitle>
          <CardDescription>Enter the email address you will sign up with.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              join.mutate(String(new FormData(event.currentTarget).get("email")).trim());
            }}
          >
            <Field label="Email" name="email" type="email" autoComplete="email" />
            {join.error ? (
              <p role="alert" className="text-sm text-destructive">
                {join.error.message}. <Link to="/sign-in" className="underline">Sign in</Link>
              </p>
            ) : null}
            <Button type="submit" variant="brand" disabled={join.isPending || token === ""}>
              {join.isPending ? "Checking…" : "Continue"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
