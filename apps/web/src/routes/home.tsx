import { useState } from "react";
import { useNavigate } from "react-router";
import { useSession } from "@/app/session";
import { AccessGate, useAccess } from "@/features/access";
import { HowItWorks, LiveDemo } from "@/features/landing";
import { PromptBox } from "@/features/projects/prompt-box";
import { PENDING_PROMPT_KEY, useStartProject } from "@/features/projects/start-project";
import { TemplateGallery } from "@/features/projects/template-gallery";

export function HomePage() {
  const navigate = useNavigate();
  const { user, pending } = useSession();
  const visitor = !user && !pending;
  const access = useAccess(user !== null);
  const start = useStartProject();
  const [draft, setDraft] = useState({ id: "", prompt: sessionStorage.getItem(PENDING_PROMPT_KEY) ?? "" });

  const submit = (prompt: string) => {
    if (!user) {
      sessionStorage.setItem(PENDING_PROMPT_KEY, prompt);
      navigate("/sign-in?next=/");
      return;
    }
    sessionStorage.removeItem(PENDING_PROMPT_KEY);
    start.mutate(prompt, { onSuccess: ({ project }) => navigate(`/projects/${project.id}`) });
  };

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-6 px-4 py-10 text-center">
      <div className="flex flex-col gap-3">
        <h1 className="text-4xl font-semibold tracking-tight">What do you want to build?</h1>
        <p className="text-balance text-muted-foreground">
          Describe a web app. A team of AI agents plans it, writes it and checks it, and you watch it come together in a live preview.
        </p>
      </div>
      <AccessGate access={access.data}>
        <PromptBox
          key={draft.id}
          initial={draft.prompt}
          autoFocus={draft.id !== ""}
          pending={start.isPending}
          placeholder="A habit tracker with streaks and a weekly chart…"
          submitLabel="Build it"
          onSubmit={submit}
        />
      </AccessGate>
      {start.error ? <p className="text-sm text-destructive">{start.error.message}</p> : null}
      <TemplateGallery onPick={setDraft} />
      {visitor ? (
        <>
          <LiveDemo />
          <HowItWorks />
        </>
      ) : null}
    </section>
  );
}
