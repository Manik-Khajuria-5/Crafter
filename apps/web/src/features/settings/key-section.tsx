import { ErrorState, LoadingState } from "@/components/states";
import { KeyForm } from "./key-form";
import { useOwnKey, useRemoveKey, useSaveKey } from "./key-queries";

export function KeySection() {
  const { data, error, refetch } = useOwnKey();
  const save = useSaveKey();
  const remove = useRemoveKey();
  if (error) return <ErrorState title="Could not load your key" error={error} onRetry={() => void refetch()} />;
  if (!data) return <LoadingState />;
  return (
    <KeyForm
      state={data}
      pending={save.isPending || remove.isPending}
      error={save.error?.message ?? null}
      onSave={(apiKey, saved) => save.mutate(apiKey, { onSuccess: saved })}
      onRemove={() => remove.mutate()}
    />
  );
}
