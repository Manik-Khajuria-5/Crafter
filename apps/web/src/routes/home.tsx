import { useState } from "react";
import { useNavigate } from "react-router";
import { useSession } from "@/app/session";
import { AccessGate, useAccess } from "@/features/access";
import { HowItWorks, LiveDemo } from "@/features/landing";
import { PromptBox } from "@/features/projects/prompt-box";
import { PENDING_PROMPT_KEY, useStartProject } from "@/features/projects/start-project";
import { TemplateGallery } from "@/features/projects/template-gallery";
import type { Template } from "@/features/projects/templates";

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

  const pickTemplate = (template: Template) => {
    setDraft(template);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="flex w-full flex-col">
      <section className="relative isolate -mt-14 flex min-h-[min(46rem,88dvh)] flex-col items-center justify-center px-4 pt-24 pb-28 text-center">
        <div aria-hidden className="sky absolute inset-0 -z-10" />
        <div className="rise flex w-full max-w-2xl flex-col items-center gap-8">
          <div className="flex flex-col gap-4">
            <h1 className="text-4xl font-semibold tracking-tighter text-balance sm:text-6xl">What do you want to build?</h1>
            <p className="text-balance sm:text-lg">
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
          {start.error ? (
            <p role="alert" className="rounded-md bg-card px-3 py-2 text-sm text-destructive">
              {start.error.message}
            </p>
          ) : null}
        </div>
      </section>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-24 px-4 pt-4 pb-24">
        <TemplateGallery onPick={pickTemplate} />
        {visitor ? (
          <>
            <LiveDemo />
            <HowItWorks />
          </>
        ) : null}
      </div>
    </div>
  );
}
