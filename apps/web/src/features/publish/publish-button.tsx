import { Rocket } from "lucide-react";
import { useState } from "react";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { PublishForm } from "./publish-form";
import { usePublication, usePublish, useUnpublish } from "./queries";

export function PublishButton({ projectId, building, ready }: { projectId: string; building: boolean; ready: boolean }) {
  const [open, setOpen] = useState(false);
  const { data, error, refetch } = usePublication(projectId);
  const publish = usePublish(projectId);
  const unpublish = useUnpublish(projectId);
  const pending = data?.publication?.status === "PENDING";
  const failure = publish.error ?? unpublish.error;

  return (
    <>
      <Button variant="brand" size="sm" className="ml-auto" disabled={!ready} onClick={() => setOpen(true)}>
        <Rocket aria-hidden />
        {pending ? "Publishing…" : data?.publication?.url ? "Published" : "Publish"}
      </Button>
      <Dialog open={open} label="Publish your app" onClose={() => setOpen(false)}>
        {data ? (
          <PublishForm
            state={data}
            building={building}
            sending={publish.isPending || unpublish.isPending}
            error={failure?.message ?? null}
            onPublish={(slug) => {
              unpublish.reset();
              publish.mutate(slug);
            }}
            onUnpublish={() => {
              publish.reset();
              unpublish.mutate();
            }}
          />
        ) : error ? (
          <ErrorState title="Could not load the publish status" error={error} onRetry={() => void refetch()} />
        ) : (
          <LoadingState />
        )}
      </Dialog>
    </>
  );
}
