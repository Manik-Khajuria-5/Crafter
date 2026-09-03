import { runBuild, type BuildOutcome, type ChatMessage, type EventSink, type ProviderRegistry, type RoundRecord, type Sandbox } from "@crafter/agents";
import type { Logger, RunJob, RunStatus } from "@crafter/shared";
import type { ProjectRestorer } from "./restore";
import { rewindProject } from "./rewind";
import { openSandbox } from "./sandboxes";

export type ProjectSandboxState = { sandboxId: string | null };

export type RunProgress = { status: RunStatus; messages: ChatMessage[]; rounds: number };

export interface ProjectStore {
  sandboxState(projectId: string): Promise<ProjectSandboxState | undefined>;
  saveSandbox(projectId: string, sandboxId: string, previewUrl: string | null): Promise<void>;
  history(projectId: string, excludeRunId: string): Promise<ChatMessage[]>;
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
    const sandbox = await openSandbox({ projectId: job.projectId, runId: job.runId }, deps);
    if (job.kind === "rewind") {
      const previewUrl = await rewindProject(job, sandbox, deps);
      await deps.projects.saveSandbox(job.projectId, sandbox.id, previewUrl);
      await sandbox.keepAlive(deps.keepAliveMs ?? PREVIEW_KEEP_ALIVE_MS);
      return undefined;
    }
    const history = job.kind === "followup" ? await deps.projects.history(job.projectId, job.runId) : [];
    const outcome = await runBuild(job.prompt, {
      sandbox,
      history,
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
    deps.logger.error({ err: error, runId: job.runId }, "run crashed");
    await deps.onEvent({ type: "run_failed", error: error instanceof Error ? error.message : String(error) });
    return undefined;
  }
}
