import { SandboxGoneError, type Sandbox } from "@crafter/agents";
import type { Logger } from "@crafter/shared";
import type { ProjectStore, SandboxProvider } from "./process-run";
import type { ProjectRestorer } from "./restore";

export type OpenSandboxDeps = {
  projects: Pick<ProjectStore, "sandboxState" | "saveSandbox">;
  sandboxes: SandboxProvider;
  restore?: ProjectRestorer;
  logger: Logger;
  sleep?: (ms: number) => Promise<void>;
};

export const CONNECT_ATTEMPTS = 3;
export const CONNECT_DELAY_MS = 1_000;

async function reconnect(sandboxId: string, deps: OpenSandboxDeps): Promise<Sandbox | undefined> {
  const sleep = deps.sleep ?? Bun.sleep;
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await deps.sandboxes.connect(sandboxId);
    } catch (error) {
      if (error instanceof SandboxGoneError) return undefined;
      deps.logger.warn({ err: error, sandboxId, attempt }, "could not reach the sandbox");
      if (attempt >= CONNECT_ATTEMPTS) throw error;
      await sleep(CONNECT_DELAY_MS * 2 ** (attempt - 1));
    }
  }
}

export async function openSandbox(owner: { projectId: string; runId: string }, deps: OpenSandboxDeps): Promise<Sandbox> {
  const { projectId } = owner;
  const state = await deps.projects.sandboxState(projectId);
  if (!state) throw new Error(`project ${projectId} no longer exists`);
  const existing = state.sandboxId ? await reconnect(state.sandboxId, deps) : undefined;
  if (existing) return existing;

  const sandbox = await deps.sandboxes.create({ ...owner });
  try {
    const restored = (await deps.restore?.(projectId, sandbox)) ?? false;
    if (state.sandboxId) deps.logger.info({ projectId, gone: state.sandboxId, sandboxId: sandbox.id, restored }, "replaced a dead sandbox");
    await deps.projects.saveSandbox(projectId, sandbox.id, null);
    return sandbox;
  } catch (error) {
    await sandbox.kill().catch(() => undefined);
    throw error;
  }
}
