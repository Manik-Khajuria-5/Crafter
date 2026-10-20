import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { usePageTitle } from "@/app/page-title";
import { authClient } from "@/lib/auth";
import { AuthCard, Field } from "./auth-card";
import { safeNext } from "./safe-next";

export function SignInPage() {
  usePageTitle("Sign in");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (form: FormData) => {
    setPending(true);
    setError(null);
    const { error } = await authClient.signIn.email({ email: String(form.get("email")), password: String(form.get("password")) });
    setPending(false);
    if (error) return setError(error.message ?? "could not sign in");
    navigate(safeNext(params.get("next")), { replace: true });
  };

  return (
    <AuthCard
      title="Sign in"
      description="Welcome back to Crafter."
      submitLabel="Sign in"
      pending={pending}
      error={error}
      onSubmit={(form) => void submit(form)}
      footer={
        <>
          New here? <Link to="/sign-up" className="underline">Create an account</Link>
        </>
      }
    >
      <Field label="Email" name="email" type="email" autoComplete="email" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" />
    </AuthCard>
  );
}
