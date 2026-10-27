import { TEMPLATES, type Template } from "./templates";

export function TemplateGallery({ onPick }: { onPick: (template: Template) => void }) {
  return (
    <section id="templates" aria-labelledby="templates-heading" className="flex w-full flex-col gap-5">
      <h2 id="templates-heading" className="text-3xl font-semibold tracking-tight">
        Start from a template
      </h2>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {TEMPLATES.map((template) => (
          <li key={template.id}>
            <button
              type="button"
              onClick={() => onPick(template)}
              className="group flex h-full w-full flex-col overflow-hidden rounded-xl border border-border bg-card text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:hover:translate-y-0"
            >
              <img src={`/templates/${template.id}.webp`} alt="" width={960} height={600} loading="lazy" className="aspect-8/5 w-full border-b border-border object-cover" />
              <span className="flex flex-col gap-0.5 p-4">
                <span className="font-medium">{template.title}</span>
                <span className="text-sm text-muted-foreground">{template.blurb}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
