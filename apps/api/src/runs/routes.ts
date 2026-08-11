import type { ProjectLock, RunControl } from "@crafter/queue";
import { isTerminal, type Logger, type RunQueue } from "@crafter/shared";
import { Elysia, t } from "elysia";
import { sessionGuard, type SessionResolver } from "../auth/guard";
import { HttpError, conflict, notFound } from "../http/errors";
import type { EventBus } from "../events/bus";
import type { EventRepository } from "../events/repository";
import { SSE_HEADERS, parseLastEventId, runEventStream } from "../events/sse";
import type { ProjectRepository } from "../projects/repository";
import type { RunRepository } from "./repository";

export type RunRouteDeps = {
  projects: ProjectRepository;
  runs: RunRepository;
  queue: RunQueue;
  lock: ProjectLock;
  control: RunControl;
  bus: EventBus;
  events: EventRepository;
  resolveSession: SessionResolver;
  logger: Logger;
};

const id = t.String({ format: "uuid" });

export const runRoutes = ({ projects, runs, queue, lock, control, bus, events, resolveSession, logger }: RunRouteDeps) =>
  new Elysia()
    .use(sessionGuard(resolveSession))
    .post(
      "/projects/:id/runs",
      async ({ user, params, body, set }) => {
        const project = await projects.get(user.id, params.id);
        if (!project) throw notFound("project");
        const kind = (await runs.list(project.id)).length > 0 ? "followup" : "start";
        const runId = crypto.randomUUID();
        if (!(await lock.acquire(project.id, runId))) {
          throw conflict(`a run is already in progress for this project: ${await lock.holder(project.id)}`);
        }
        let run;
        try {
          run = await runs.create(project.id, body.prompt, runId);
        } catch (error) {
          await lock.release(project.id, runId);
          throw error;
        }
        try {
          await queue.enqueue({ runId: run.id, projectId: project.id, prompt: body.prompt, kind });
        } catch (error) {
          logger.error({ err: error, runId: run.id }, "failed to enqueue run");
          await runs.markFailed(run.id, "could not schedule the run");
          await lock.release(project.id, runId);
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
      "/runs/:id/events",
      async ({ user, params, query, request }) => {
        const run = await runs.getOwned(user.id, params.id);
        if (!run) throw notFound("run");
        const stream = runEventStream({
          runId: run.id,
          lastEventId: parseLastEventId(request.headers.get("last-event-id"), query.after),
          runFinished: isTerminal(run.status),
          bus,
          events,
        });
        return new Response(stream, { headers: SSE_HEADERS });
      },
      { params: t.Object({ id }), query: t.Object({ after: t.Optional(t.String()) }) },
    )
    .post(
      "/runs/:id/stop",
      async ({ user, params, set }) => {
        const run = await runs.getOwned(user.id, params.id);
        if (!run) throw notFound("run");
        if (isTerminal(run.status)) throw conflict(`run already ${run.status.toLowerCase()}`);
        await control.requestStop(run.id);
        set.status = 202;
        return { stopping: true };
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
