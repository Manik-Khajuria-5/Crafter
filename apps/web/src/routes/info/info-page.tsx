import type { ReactNode } from "react";
import { usePageTitle } from "@/app/page-title";
import { Markdown } from "@/components/markdown";
import { PageHeader } from "@/components/page-header";

type InfoPageProps = { title: string; text: string; children?: ReactNode };

const idOf = (heading: string) => heading.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export function sectionsOf(text: string) {
  const [intro = "", ...rest] = text.trim().split(/^## /m);
  const sections = rest.map((part) => {
    const [heading = "", ...body] = part.split("\n");
    return { id: idOf(heading.trim()), heading: heading.trim(), body: body.join("\n").trim() };
  });
  return { intro: intro.trim(), sections };
}

export function InfoPage({ title, text, children }: InfoPageProps) {
  usePageTitle(title);
  const { intro, sections } = sectionsOf(text);
  return (
    <>
      <PageHeader title={title} />
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label="On this page" className="max-lg:hidden">
          <ul className="sticky top-24 flex flex-col gap-1 text-sm">
            {sections.map(({ id, heading }) => (
              <li key={id}>
                <a href={`#${id}`} className="block rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                  {heading}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <article className="flex max-w-3xl flex-col gap-5">
          {intro ? <Markdown text={intro} className="text-lg" /> : null}
          {sections.map(({ id, heading, body }) => (
            <section key={id} id={id} className="rounded-2xl border border-border bg-card p-6 shadow-xs">
              <h2 className="mb-3 text-xl font-semibold tracking-tight">{heading}</h2>
              <Markdown text={body} className="text-base [&_li]:my-1.5 [&_li]:marker:text-brand" />
            </section>
          ))}
          {children}
        </article>
      </div>
    </>
  );
}
