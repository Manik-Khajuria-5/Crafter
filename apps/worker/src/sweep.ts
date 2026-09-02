import { SandboxGoneError, type Sandbox } from "@crafter/agents";
import { projects, runs, type Database, type SnapshotRepository } from "@crafter/db";
import type { ProjectLock } from "@crafter/queue";
import { and, asc, eq, isNotNull, lt, notExists, sql } from "drizzle-orm";
import { processSnapshot, type SnapshotDeps } from "./snapshots";

export const SWEEP_BATCH = 50;

export type SweepDeps = Omit<SnapshotDeps, "snapshots"> & {
  db: Database;
  lock: ProjectLock;
  snapshots: Pick<SnapshotRepository, "list" | "markUploaded" | "markFailed">;
  idleMs: number;
  now?: () => number;
};

export type SweepResult = { closed: number; kept: number };

type IdleProject = { id: string; sandboxId: string };

async function idleProjects({ db, idleMs, now = Date.now }: SweepDeps): Promise<IdleProject[]> {
  const building = db
    .select({ id: runs.id })
    .from(runs)
    .where(and(eq(runs.projectId, projects.id), eq(runs.status, "IN_PROGRESS")));
  const rows = await db
    .select({ id: projects.id, sandboxId: projects.sandboxId })
    .from(projects)
    .where(and(isNotNull(projects.sandboxId), lt(projects.updatedAt, new Date(now() - idleMs)), notExists(building)))
    .orderBy(asc(projects.updatedAt))
    .limit(SWEEP_BATCH);
  return rows.flatMap(({ id, sandboxId }) => (sandboxId ? [{ id, sandboxId }] : []));
}

async function ensureBackup(project: IdleProject, deps: SweepDeps): Promise<void> {
  const [newest] = await deps.snapshots.list(project.id);
  if (!newest || newest.status === "UPLOADED") return;
  const { round, commitSha } = newest;
  await processSnapshot({ projectId: project.id, sandboxId: project.sandboxId, round, commitSha }, deps);
}

async function close(project: IdleProject, deps: SweepDeps): Promise<void> {
  let sandbox: Sandbox | undefined;
  try {
    sandbox = await deps.sandboxes.connect(project.sandboxId);
  } catch (error) {
    if (!(error instanceof SandboxGoneError)) throw error;
  }
  if (sandbox) {
    await ensureBackup(project, deps);
    await sandbox.kill();
  }
  await deps.db
    .update(projects)
    .set({ sandboxId: null, previewUrl: null, updatedAt: sql`${projects.updatedAt}` })
    .where(and(eq(projects.id, project.id), eq(projects.sandboxId, project.sandboxId)));
}

export async function sweepSandboxes(deps: SweepDeps): Promise<SweepResult> {
  const result: SweepResult = { closed: 0, kept: 0 };
  for (const project of await idleProjects(deps)) {
    const holder = `sweep-${crypto.randomUUID()}`;
    if (!(await deps.lock.acquire(project.id, holder))) {
      result.kept += 1;
      continue;
    }
    try {
      await close(project, deps);
      result.closed += 1;
    } catch (error) {
      deps.logger.warn({ err: error, projectId: project.id }, "could not close the idle sandbox");
      result.kept += 1;
    } finally {
      await deps.lock.release(project.id, holder);
    }
  }
  return result;
}
