import type { Builder } from "./use-builder";
import { StatusBadge } from "./status-badge";

export function BuilderHeader({ name, builder }: { name: string; builder: Builder }) {
  return (
    <>
      <h1 className="truncate text-sm font-semibold">{name}</h1>
      {builder.latest ? <StatusBadge status={builder.feed.status} /> : null}
    </>
  );
}
