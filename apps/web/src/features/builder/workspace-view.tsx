import { useState, type ReactNode } from "react";
import { CodePanel } from "@/features/code";
import { DiffPanel } from "@/features/diff";
import { HistoryPanel } from "@/features/history";
import { PipelineStrip, PlanPanel, planOf } from "@/features/plan";
import { PreviewPanel } from "@/features/preview";
import { useShortcuts } from "@/lib/shortcuts";
import type { Builder } from "./use-builder";
import { PLAN_TAB, TABS, WorkspaceTabs, type WorkspaceTab } from "./workspace-tabs";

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
  plan: ({ builder }) => <PlanPanel feed={builder.feed} />,
};

export function WorkspaceView(props: PanelProps) {
  const { feed, phase } = props.builder;
  const [chosen, setTab] = useState<WorkspaceTab | null>(null);
  const tabs = planOf(feed).length > 0 ? [...TABS, PLAN_TAB] : TABS;
  const fallback: WorkspaceTab = tabs.includes(PLAN_TAB) && phase.running ? "plan" : "preview";
  const tab = tabs.find(({ id }) => id === chosen)?.id ?? fallback;
  useShortcuts(Object.fromEntries(tabs.map(({ id, shortcut }) => [shortcut, () => setTab(id)])));
  const Panel = PANELS[tab];
  return (
    <>
      <PipelineStrip feed={feed} />
      <WorkspaceTabs tabs={tabs} tab={tab} onChange={setTab}>
        <Panel {...props} />
      </WorkspaceTabs>
    </>
  );
}
