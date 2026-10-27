import type { ReactNode } from "react";

type PageHeaderProps = { title: string; description?: string; children?: ReactNode };

export function PageHeader({ title, description, children }: PageHeaderProps) {
  return (
    <div className="glow border-b border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-end justify-between gap-6 px-4 pt-12 pb-10">
        <div className="flex flex-col items-start gap-3">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
          {description ? <p className="max-w-xl text-muted-foreground sm:text-lg">{description}</p> : null}
        </div>
        {children}
      </div>
    </div>
  );
}
