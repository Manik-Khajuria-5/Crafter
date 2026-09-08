import { useState, type ReactNode } from "react";
import { CodePanel } from "@/features/code";
import { DiffPanel } from "@/features/diff";
import { HistoryPanel } from "@/features/history";
import { PreviewPanel } from "@/features/preview";
import { useShortcuts } from "@/lib/shortcuts";
import type { Builder } from "./use-builder";
import { TABS, WorkspaceTabs, type WorkspaceTab } from "./workspace-tabs";

type PanelProps = { projectId: string; builder: Builder };

const PANELS: Record<WorkspaceTab, (props: PanelProps) => ReactNode> = {
  preview: ({ projectId, builder }) => (
    <PreviewPanel projectId={projectId} url={builder.previewUrl} building={builder.phase.running} hint={builder.phase.previewHint} buildErrors={builder.buildErrors} />
  ),
  code: ({ projectId }) => <CodePanel projectId={projectId} />,
  changes: ({ projectId, builder }) => <DiffPanel projectId={projectId} feed={builder.feed} />,
  history: ({ projectId, builder }) => (
    <HistoryPanel projectId={projectId} busy={builder.phase.running || builder.phase.waiting} />
  ),
};

export function WorkspaceView(props: PanelProps) {
  const [tab, setTab] = useState<WorkspaceTab>("preview");
  useShortcuts(Object.fromEntries(TABS.map(({ id, shortcut }) => [shortcut, () => setTab(id)])));
  const Panel = PANELS[tab];
  return (
    <WorkspaceTabs tab={tab} onChange={setTab}>
      <Panel {...props} />
    </WorkspaceTabs>
  );
}
