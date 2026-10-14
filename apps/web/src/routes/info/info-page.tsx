import type { ReactNode } from "react";
import { usePageTitle } from "@/app/page-title";
import { Markdown } from "@/components/markdown";

type InfoPageProps = { title: string; text: string; children?: ReactNode };

export function InfoPage({ title, text, children }: InfoPageProps) {
  usePageTitle(title);
  return (
    <article className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <Markdown text={text} className="text-base [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-lg [&_li]:my-1" />
      {children}
    </article>
  );
}
