import type { Snapshot, SnapshotRepository } from "@crafter/db";
import { Elysia, t } from "elysia";
import { sessionGuard, type SessionResolver } from "../auth/guard";
import { notFound } from "../http/errors";
import type { ProjectRepository } from "../projects/repository";
import { createRunLauncher, type LaunchDeps } from "../runs/launch";

export type HistoryRouteDeps = LaunchDeps & { projects: ProjectRepository; snapshots: SnapshotRepository; resolveSession: SessionResolver };

const id = t.String({ format: "uuid" });

const toVersion = (row: Snapshot, index: number, rows: Snapshot[]) => ({
  id: row.id,
  version: rows.length - index,
  runId: row.runId,
  round: row.round,
  summary: row.summary,
  filesChanged: row.filesChanged,
  commitSha: row.commitSha,
  status: row.status,
  createdAt: row.createdAt,
});

export const historyRoutes = ({ projects, snapshots, resolveSession, ...launchDeps }: HistoryRouteDeps) => {
  const launch = createRunLauncher(launchDeps);
  const versionsOf = async (projectId: string) => (await snapshots.list(projectId)).map(toVersion);
  return new Elysia({ prefix: "/projects/:id" })
    .use(sessionGuard(resolveSession))
    .resolve(async ({ user, params }) => {
      const project = await projects.get(user.id, params.id);
      if (!project) throw notFound("project");
      return { project };
    })
    .get("/versions", async ({ project }) => ({ versions: await versionsOf(project.id) }), { params: t.Object({ id }) })
    .post(
      "/rewind",
      async ({ project, body, set }) => {
        const target = (await versionsOf(project.id)).find((version) => version.id === body.versionId);
        if (!target) throw notFound("version");
        const { commitSha, version } = target;
        const run = await launch({ projectId: project.id, prompt: `Go back to version ${version}`, kind: "rewind", rewindTo: { commitSha, version } });
        set.status = 201;
        return { run };
      },
      { params: t.Object({ id }), body: t.Object({ versionId: id }) },
    );
};
