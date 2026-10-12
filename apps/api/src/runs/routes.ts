import type { ProjectLock, RunControl } from "@crafter/queue";
import { cleanPrompt, isPaused, isTerminal, type Logger, type RunQueue } from "@crafter/shared";
import { Elysia, t } from "elysia";
import { createAccessGate, type AccessGateDeps } from "../access/gate";
import { sessionGuard, type SessionResolver } from "../auth/guard";
import { badRequest, conflict, notFound } from "../http/errors";
import type { Announce } from "../events/announce";
import type { EventBus } from "../events/bus";
import type { EventRepository } from "../events/repository";
import { SSE_HEADERS, parseLastEventId, runEventStream } from "../events/sse";
import type { ProjectRepository } from "../projects/repository";
import { createRunContinuer } from "./continue";
import { createRunLauncher } from "./launch";
import type { RunRepository } from "./repository";

export type RunRouteDeps = AccessGateDeps & {
  projects: ProjectRepository;
  runs: RunRepository;
  queue: RunQueue;
  lock: ProjectLock;
  control: RunControl;
  announce: Announce;
  bus: EventBus;
  events: EventRepository;
  resolveSession: SessionResolver;
  logger: Logger;
};

const id = t.String({ format: "uuid" });

export const runRoutes = ({ projects, runs, queue, lock, control, announce, bus, events, resolveSession, logger, access, vault }: RunRouteDeps) => {
  const gate = createAccessGate({ access, vault });
  const launch = createRunLauncher({ runs, queue, lock, announce, logger });
  const resume = createRunContinuer({ events, announce, queue, lock, logger });
  return new Elysia()
    .use(sessionGuard(resolveSession))
    .post(
      "/projects/:id/runs",
      async ({ user, params, body, set }) => {
        const project = await projects.get(user.id, params.id);
        if (!project) throw notFound("project");
        const prompt = cleanPrompt(body.prompt);
        if (!prompt) throw badRequest("describe what you want to build");
        await gate.require(user);
        const kind = (await runs.list(project.id)).length > 0 ? "followup" : "start";
        const run = await launch({ projectId: project.id, prompt, kind });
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
        if (isPaused(run.status)) await announce(run.id, { type: "run_stopped", reason: "stopped by user" });
        else await control.requestStop(run.id);
        set.status = 202;
        return { stopping: true };
      },
      { params: t.Object({ id }) },
    )
    .post(
      "/runs/:id/continue",
      async ({ user, params, body, set }) => {
        const run = await runs.getOwned(user.id, params.id);
        if (!run) throw notFound("run");
        await gate.require(user);
        await resume(run, body);
        set.status = 202;
        return { resumed: true };
      },
      {
        params: t.Object({ id }),
        body: t.Object({
          answers: t.Optional(t.Array(t.Object({ questionId: t.String(), answer: t.String({ maxLength: 2_000 }) }), { maxItems: 10 })),
          designId: t.Optional(id),
        }),
      },
    )
    .get(
      "/runs/:id/designs/:designId",
      async ({ user, params }) => {
        const run = await runs.getOwned(user.id, params.id);
        const design = run && (await runs.design(run.id, params.designId));
        if (!design) throw notFound("design");
        return { design };
      },
      { params: t.Object({ id, designId: id }) },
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
};
