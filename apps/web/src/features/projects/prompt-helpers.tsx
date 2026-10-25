import { ChartColumn, Palette, Save, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";

const HELPERS = [
  { label: "Suggest features", icon: Sparkles, tint: "text-pink-500", text: "Suggest a few useful features and add them." },
  { label: "Customize UI style", icon: Palette, tint: "text-amber-500", text: "Give it a clean, modern look with one friendly accent colour." },
  { label: "Add a chart", icon: ChartColumn, tint: "text-indigo-500", text: "Show the key numbers in a chart." },
  { label: "Save my data", icon: Save, tint: "text-emerald-500", text: "Keep the data in the browser so it is there next time." },
];

const toggled = (prompt: string, text: string) => (prompt.includes(text) ? prompt.replace(text, "").trim() : `${prompt.trim()} ${text}`.trim());

export function PromptHelpers({ prompt, onChange }: { prompt: string; onChange: (prompt: string) => void }) {
  return (
    <div role="group" aria-label="Add to your request" className="flex flex-wrap gap-1.5">
      {HELPERS.map(({ label, icon: Icon, tint, text }) => (
        <button
          key={label}
          type="button"
          aria-pressed={prompt.includes(text)}
          onClick={() => onChange(toggled(prompt, text))}
          className={cn("flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-brand aria-pressed:bg-brand/8")}
        >
          <Icon aria-hidden className={cn("size-3.5", tint)} />
          {label}
        </button>
      ))}
    </div>
  );
}
