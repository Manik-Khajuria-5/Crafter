import { runBuild, type BuildOutcome, type ChatMessage, type ComplexityCache, type EventSink, type ProviderRegistry, type RoundRecord, type Sandbox } from "@crafter/agents";
import type { Logger, RunJob, RunStatus } from "@crafter/shared";
import { promptWithAnswers, runGates } from "./gates";
import type { ProjectRestorer } from "./restore";
import { rewindProject } from "./rewind";
import { openSandbox } from "./sandboxes";

export type ProjectSandboxState = { sandboxId: string | null };

export type ProjectHistory = { messages: ChatMessage[]; earlierWork?: string };

export type RunProgress = { status: RunStatus; messages: ChatMessage[]; rounds: number };

export interface ProjectStore {
  sandboxState(projectId: string): Promise<ProjectSandboxState | undefined>;
  saveSandbox(projectId: string, sandboxId: string, previewUrl: string | null): Promise<void>;
  history(projectId: string, excludeRunId: string): Promise<ProjectHistory>;
  complexity(projectId: string): ComplexityCache;
  progress(runId: string): Promise<RunProgress>;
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

async function neverBuilt(projectId: string, projects: ProjectStore): Promise<boolean> {
  const state = await projects.sandboxState(projectId);
  return !state?.sandboxId && (await projects.complexity(projectId).read()) === null;
}

export async function processRun(job: RunJob, deps: ProcessDeps): Promise<BuildOutcome | undefined> {
  if (deps.signal?.aborted) {
    await deps.onEvent({ type: "run_stopped", reason: "stopped before it started" });
    return undefined;
  }
  try {
    const progress = await deps.projects.progress(job.runId);
    if (progress.status !== "IN_PROGRESS") {
      deps.logger.warn({ status: progress.status }, "skipping a job for a run that is not in progress");
      return undefined;
    }
    const openProject = () => openSandbox({ projectId: job.projectId, runId: job.runId }, deps);
    if (job.kind === "rewind") {
      const sandbox = await openProject();
      const previewUrl = await rewindProject(job, sandbox, deps);
      await deps.projects.saveSandbox(job.projectId, sandbox.id, previewUrl);
      await sandbox.keepAlive(deps.keepAliveMs ?? PREVIEW_KEEP_ALIVE_MS);
      return undefined;
    }
    const { messages: history, earlierWork }: ProjectHistory = job.kind === "start" ? { messages: [] } : await deps.projects.history(job.projectId, job.runId);
    const fresh = progress.messages.length === 0;
    if (fresh && job.kind !== "continue") {
      await deps.onEvent({ type: "run_started", prompt: job.prompt });
      const { registry, onEvent, signal } = deps;
      const complexity = deps.projects.complexity(job.projectId);
      const firstBuild = job.kind === "start" || (await neverBuilt(job.projectId, deps.projects));
      const verdict = await runGates(job, { registry, onEvent, complexity, history, firstBuild, ...(signal ? { signal } : {}) });
      if (verdict !== "build") return undefined;
    }
    const sandbox = await openProject();
    const prompt = job.kind === "continue" ? promptWithAnswers(job.prompt, job.answers ?? []) : job.prompt;
    const outcome = await runBuild(prompt, {
      sandbox,
      history,
      ...(earlierWork ? { priorSummary: earlierWork } : {}),
      announced: fresh,
      resume: progress.messages,
      firstRound: progress.rounds,
      onMessage: (message) => deps.projects.remember(job.runId, message),
      registry: deps.registry,
      onEvent: deps.onEvent,
      onRound: async (record) => deps.onRound?.(record, sandbox.id),
      ...(deps.signal ? { signal: deps.signal } : {}),
    });
    await deps.projects.saveSandbox(job.projectId, sandbox.id, outcome.previewUrl);
    await sandbox.keepAlive(deps.keepAliveMs ?? PREVIEW_KEEP_ALIVE_MS);
    return outcome;
  } catch (error) {
    if (deps.signal?.aborted) {
      await deps.onEvent({ type: "run_stopped", reason: typeof deps.signal.reason === "string" ? deps.signal.reason : "stopped by user" });
      return undefined;
    }
    deps.logger.error({ err: error, runId: job.runId }, "run crashed");
    await deps.onEvent({ type: "run_failed", error: error instanceof Error ? error.message : String(error) });
    return undefined;
  }
}
