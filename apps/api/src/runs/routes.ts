import type { Logger, RunQueue } from "@crafter/shared";
import { Elysia, t } from "elysia";
import { sessionGuard, type SessionResolver } from "../auth/guard";
import { HttpError, notFound } from "../http/errors";
import type { ProjectRepository } from "../projects/repository";
import type { RunRepository } from "./repository";

export type RunRouteDeps = {
  projects: ProjectRepository;
  runs: RunRepository;
  queue: RunQueue;
  resolveSession: SessionResolver;
  logger: Logger;
};

const id = t.String({ format: "uuid" });

export const runRoutes = ({ projects, runs, queue, resolveSession, logger }: RunRouteDeps) =>
  new Elysia()
    .use(sessionGuard(resolveSession))
    .post(
      "/projects/:id/runs",
      async ({ user, params, body, set }) => {
        const project = await projects.get(user.id, params.id);
        if (!project) throw notFound("project");
        const run = await runs.create(project.id, body.prompt);
        try {
          await queue.enqueue({ runId: run.id, projectId: project.id, prompt: body.prompt, kind: "start" });
        } catch (error) {
          logger.error({ err: error, runId: run.id }, "failed to enqueue run");
          await runs.markFailed(run.id, "could not schedule the run");
          throw new HttpError(503, "queue_unavailable", "could not schedule the run, try again shortly");
        }
        set.status = 201;
        return { run };
      },
      { params: t.Object({ id }), body: t.Object({ prompt: t.String({ minLength: 1, maxLength: 20_000 }) }) },
    )
    .get(
      "/projects/:id/runs",
      async ({ user, params }) => {
        const project = await projects.get(user.id, params.id);
        if (!project) throw notFound("project");
        return { runs: await runs.list(project.id) };
      },
      { params: t.Object({ id }) },
    )
    .get(
      "/runs/:id",
      async ({ user, params }) => {
        const run = await runs.getOwned(user.id, params.id);
        if (!run) throw notFound("run");
        return { run };
      },
      { params: t.Object({ id }) },
    );
