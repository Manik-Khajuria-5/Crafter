import type { CoderModel } from "@crafter/shared/client";
import type { ModelOption } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { useUpdateSettings } from "./queries";

export function ModelPicker({ models, value }: { models: ModelOption[]; value: CoderModel }) {
  const update = useUpdateSettings();
  return (
    <fieldset className="flex flex-col gap-2" disabled={update.isPending}>
      <legend className="sr-only">Coding model</legend>
      {models.map((model) => (
        <label
          key={model.id}
          className={cn("flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4 transition-colors hover:bg-muted/50", value === model.id && "border-brand bg-brand/5")}
        >
          <input
            type="radio"
            name="model"
            value={model.id}
            checked={value === model.id}
            onChange={() => update.mutate({ preferredModel: model.id })}
            className="mt-1 accent-brand"
          />
          <span className="flex flex-col">
            <span className="text-sm font-medium">{model.label}</span>
            <span className="text-xs text-muted-foreground">{model.note}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
