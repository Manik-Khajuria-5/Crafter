import { describePreferences, runBuild, runComplexBuild, type ChatMessage, type ComplexityCache, type EventSink, type ProviderRegistry, type RoundRecord, type Sandbox, type SavedTodo } from "@crafter/agents";
import type { Logger, RunJob, RunStatus } from "@crafter/shared";
import type { DecisionStore } from "./decisions";
import { briefFor, runGates } from "./gates";
import type { ProjectRestorer } from "./restore";
import { rewindProject } from "./rewind";
import { openSandbox } from "./sandboxes";

export type ProjectSandboxState = { sandboxId: string | null };

export type ProjectHistory = { messages: ChatMessage[]; earlierWork?: string };

export type RunProgress = { status: RunStatus; messages: ChatMessage[]; rounds: number };

export interface ProjectStore extends DecisionStore {
  hasBuilt(projectId: string): Promise<boolean>;
  sandboxState(projectId: string): Promise<ProjectSandboxState | undefined>;
  saveSandbox(projectId: string, sandboxId: string, previewUrl: string | null): Promise<void>;
  history(projectId: string, excludeRunId: string): Promise<ProjectHistory>;
  complexity(projectId: string): ComplexityCache;
  progress(runId: string): Promise<RunProgress>;
  todos(runId: string): Promise<SavedTodo[]>;
  remember(runId: string, message: ChatMessage): Promise<void>;
}

export interface SandboxProvider {
  create(metadata: Record<string, string>): Promise<Sandbox>;
  connect(id: string): Promise<Sandbox>;
}

export type ProcessDeps = {
  projects: ProjectStore;
  sandboxes: SandboxProvider;
  registry: Pick<ProviderRegistry, "forRole">;
  restore?: ProjectRestorer;
  onEvent: EventSink;
  onRound?: (record: RoundRecord, sandboxId: string) => Promise<void>;
  logger: Logger;
  signal?: AbortSignal;
  keepAliveMs?: number;
};

export const PREVIEW_KEEP_ALIVE_MS = 30 * 60 * 1000;

export async function processRun(job: RunJob, deps: ProcessDeps): Promise<void> {
  if (deps.signal?.aborted) {
    await deps.onEvent({ type: "run_stopped", reason: "stopped before it started" });
    return;
  }
  try {
    const progress = await deps.projects.progress(job.runId);
    if (progress.status !== "IN_PROGRESS") {
      deps.logger.warn({ status: progress.status }, "skipping a job for a run that is not in progress");
      return;
    }
    const openProject = () => openSandbox({ projectId: job.projectId, runId: job.runId }, deps);
    if (job.kind === "rewind") {
      const sandbox = await openProject();
      const previewUrl = await rewindProject(job, sandbox, deps);
      await deps.projects.saveSandbox(job.projectId, sandbox.id, previewUrl);
      await sandbox.keepAlive(deps.keepAliveMs ?? PREVIEW_KEEP_ALIVE_MS);
      return;
    }
    const { messages: history, earlierWork }: ProjectHistory = job.kind === "start" ? { messages: [] } : await deps.projects.history(job.projectId, job.runId);
    const fresh = progress.messages.length === 0;
    const saved = fresh ? await deps.projects.todos(job.runId) : [];
    const firstBuild = job.kind !== "followup" || !(await deps.projects.hasBuilt(job.projectId));
    const decisions = await deps.projects.decisions(job.runId);
    if (fresh && saved.length === 0) {
      if (job.kind !== "continue") await deps.onEvent({ type: "run_started", prompt: job.prompt });
      const { registry, onEvent, projects, signal } = deps;
      const complexity = projects.complexity(job.projectId);
      const saveDesigns = projects.saveDesigns.bind(projects, job.runId);
      const verdict = await runGates(job, { registry, onEvent, complexity, history, firstBuild, decisions, saveDesigns, ...(signal ? { signal } : {}) });
      if (verdict !== "build") return;
    }
    const sandbox = await openProject();
    const prompt = briefFor(job.prompt, decisions);
    const design = decisions.designId ? await deps.projects.design(job.runId, decisions.designId) : undefined;
    const shared = {
      sandbox,
      firstRound: progress.rounds,
      registry: deps.registry,
      onEvent: deps.onEvent,
      onRound: async (record: RoundRecord) => deps.onRound?.(record, sandbox.id),
      ...(deps.signal ? { signal: deps.signal } : {}),
    };
    const style = describePreferences(decisions.preferences);
    const buildWithTeam = () => runComplexBuild(prompt, { ...shared, saved, ...(style ? { background: style } : {}), ...(design ? { design } : {}) });
    const buildAlone = () =>
      runBuild(prompt, {
        ...shared,
        history,
        ...(earlierWork ? { priorSummary: earlierWork } : {}),
        announced: fresh,
        resume: progress.messages,
        onMessage: (message) => deps.projects.remember(job.runId, message),
      });
    const needsTeam = saved.length > 0 || (fresh && firstBuild && (await deps.projects.complexity(job.projectId).read()) === true);
    const { previewUrl } = await (needsTeam ? buildWithTeam() : buildAlone());
    await deps.projects.saveSandbox(job.projectId, sandbox.id, previewUrl);
    await sandbox.keepAlive(deps.keepAliveMs ?? PREVIEW_KEEP_ALIVE_MS);
  } catch (error) {
    if (deps.signal?.aborted) {
      await deps.onEvent({ type: "run_stopped", reason: typeof deps.signal.reason === "string" ? deps.signal.reason : "stopped by user" });
      return;
    }
    deps.logger.error({ err: error, runId: job.runId }, "run crashed");
    await deps.onEvent({ type: "run_failed", error: error instanceof Error ? error.message : String(error) });
  }
}
