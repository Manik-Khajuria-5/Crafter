import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { usePageTitle } from "@/app/page-title";
import { authClient } from "@/lib/auth";
import { AuthCard, Field } from "./auth-card";

export function SignUpPage() {
  usePageTitle("Create an account");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (form: FormData) => {
    setPending(true);
    setError(null);
    const { error } = await authClient.signUp.email({
      name: String(form.get("name")),
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    setPending(false);
    if (error) return setError(error.message ?? "could not create the account");
    navigate("/projects", { replace: true });
  };

  return (
    <AuthCard
      title="Create an account"
      description="Start building apps from a prompt."
      submitLabel="Sign up"
      pending={pending}
      error={error}
      onSubmit={(form) => void submit(form)}
      footer={
        <>
          Already have an account? <Link to="/sign-in" className="underline">Sign in</Link>
        </>
      }
    >
      <Field label="Name" name="name" type="text" autoComplete="name" />
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={params.get("email") ?? ""} />
      <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} />
    </AuthCard>
  );
}
