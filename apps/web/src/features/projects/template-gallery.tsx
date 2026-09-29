import { TEMPLATES, type Template } from "./templates";

export function TemplateGallery({ onPick }: { onPick: (template: Template) => void }) {
  return (
    <section aria-labelledby="templates-heading" className="flex w-full flex-col gap-3 text-left">
      <h2 id="templates-heading" className="text-sm font-medium text-muted-foreground">
        Or start from an idea
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TEMPLATES.map((template) => (
          <li key={template.id}>
            <button
              type="button"
              onClick={() => onPick(template)}
              className="flex h-full w-full flex-col gap-1 rounded-lg border border-border p-3 text-left transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className="text-sm font-medium">{template.title}</span>
              <span className="text-xs text-muted-foreground">{template.blurb}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
