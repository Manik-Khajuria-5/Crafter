import { PublishButton } from "@/features/publish";
import type { Builder } from "./use-builder";
import { BuilderBar } from "./builder-bar";
import { StatusBadge } from "./status-badge";

export function BuilderHeader({ projectId, name, builder }: { projectId: string; name: string; builder: Builder }) {
  return (
    <BuilderBar>
      <h1 className="truncate text-sm font-semibold">{name}</h1>
      {builder.latest ? <StatusBadge status={builder.feed.status} /> : null}
      <PublishButton projectId={projectId} building={builder.phase.running || builder.phase.waiting} ready={Boolean(builder.previewUrl)} />
    </BuilderBar>
  );
}
