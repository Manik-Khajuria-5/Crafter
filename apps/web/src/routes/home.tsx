import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useSession } from "@/app/session";
import { AccessGate, useAccess } from "@/features/access";
import { HowItWorks, LiveDemo, Pricing } from "@/features/landing";
import { PopularIdeas } from "@/features/projects/popular-ideas";
import { PromptBox } from "@/features/projects/prompt-box";
import { PENDING_PROMPT_KEY, useStartProject } from "@/features/projects/start-project";
import { TemplateGallery } from "@/features/projects/template-gallery";
import type { Template } from "@/features/projects/templates";

const FACTS = ["React, TypeScript and Tailwind", "Every version saved", "Publish to the web", "Edit by chatting"];

export function HomePage() {
  const navigate = useNavigate();
  const { user, pending } = useSession();
  const visitor = !user && !pending;
  const access = useAccess(user !== null);
  const start = useStartProject();
  const [draft, setDraft] = useState({ id: "", prompt: sessionStorage.getItem(PENDING_PROMPT_KEY) ?? "" });

  useEffect(() => sessionStorage.removeItem(PENDING_PROMPT_KEY), []);

  const submit = (prompt: string) => {
    if (!user) {
      sessionStorage.setItem(PENDING_PROMPT_KEY, prompt);
      navigate("/sign-in?next=/");
      return;
    }
    start.mutate(prompt, { onSuccess: ({ project }) => navigate(`/projects/${project.id}`) });
  };

  const pickTemplate = (template: Template) => {
    setDraft(template);
    document.getElementById("build")?.scrollIntoView();
  };

  return (
    <div className="flex w-full flex-col">
      <div className="relative">
        <section id="build" className="relative isolate flex flex-col items-center gap-6 overflow-hidden px-4 pt-14 pb-16 text-center">
          <div aria-hidden className="sky absolute inset-0 -z-10" />
          <div className="flex flex-col items-center gap-4">
            <p className="flex items-center gap-2 rounded-full border border-brand/25 bg-brand/8 px-3.5 py-1 text-sm font-medium text-brand">
              <Sparkles aria-hidden className="size-4" />
              AI app builder
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-[3.375rem]">
              Build anything <span className="rainbow">with plain English.</span>
            </h1>
            <p className="max-w-xl text-balance text-muted-foreground sm:text-lg">
              Describe what you want to create. Watch AI agents plan it, write the code and check it, then publish your app.
            </p>
          </div>
          <div className="flex w-full max-w-3xl flex-col items-center gap-4">
            <AccessGate access={access.data}>
              <PromptBox
                key={draft.id}
                initial={draft.prompt}
                autoFocus={draft.id !== ""}
                visitor={visitor}
                pending={start.isPending}
                placeholder="Build a sales dashboard with a chart and recent orders…"
                submitLabel="Build app"
                onSubmit={submit}
              />
            </AccessGate>
            {start.error ? (
              <p role="alert" className="rounded-md bg-card px-3 py-2 text-sm text-destructive">
                {start.error.message}
              </p>
            ) : null}
          </div>
          <div className="flex w-full max-w-4xl flex-col gap-9">
            <PopularIdeas onPick={pickTemplate} />
            <LiveDemo />
          </div>
        </section>
        <ul aria-label="What you get" className="sticky bottom-0 z-10 flex flex-wrap justify-center gap-x-8 gap-y-1 border-y border-border bg-card/90 px-4 py-3 text-sm text-muted-foreground backdrop-blur-md max-sm:static">
          {FACTS.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-24 px-4 py-24">
        <TemplateGallery onPick={pickTemplate} />
        <HowItWorks />
        <Pricing />
      </div>
    </div>
  );
}
