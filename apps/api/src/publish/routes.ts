import type { Project, Publication, PublicationAction, PublicationRepository } from "@crafter/db";
import type { ProjectLock } from "@crafter/queue";
import { SITE_NAME_MESSAGES, siteNameProblem, suggestSiteName, type Logger, type PublishQueue } from "@crafter/shared";
import { Elysia, t } from "elysia";
import { sessionGuard, type SessionResolver } from "../auth/guard";
import { HttpError, badRequest, conflict, notFound } from "../http/errors";
import type { ProjectRepository } from "../projects/repository";
import type { RunRepository } from "../runs/repository";

export type PublishRouteDeps = {
  projects: ProjectRepository;
  runs: RunRepository;
  publications: PublicationRepository;
  publishQueue: PublishQueue;
  lock: ProjectLock;
  resolveSession: SessionResolver;
  logger: Logger;
};

const params = t.Object({ id: t.String({ format: "uuid" }) });

const toView = ({ slug, action, status, error, url, publishedAt }: Publication) => ({ slug, action, status, error, url, publishedAt });

export const publishRoutes = ({ projects, runs, publications, publishQueue, lock, resolveSession, logger }: PublishRouteDeps) => {
  async function begin(project: Project, action: PublicationAction, slug: string) {
    if (await lock.holder(project.id)) throw conflict("wait for the current build to finish first");
    const started = await publications.begin(project.id, action, slug);
    if (!started.ok) throw conflict(started.reason === "taken" ? `the name "${slug}" is already taken` : "this project is already being published");
    const { publication } = started;
    const { operationId } = publication;
    try {
      await publishQueue.enqueue({ projectId: project.id, operationId });
    } catch (error) {
      logger.error({ err: error, projectId: project.id }, "failed to enqueue the publish job");
      await publications.fail(operationId, "could not be scheduled");
      throw new HttpError(503, "queue_unavailable", "could not schedule this, try again shortly");
    }
    return { publication: toView(publication) };
  }

  async function freeName(project: Project): Promise<string> {
    const plain = suggestSiteName(project.name);
    return (await publications.isTaken(project.id, plain)) ? suggestSiteName(project.name, project.id.slice(0, 6)) : plain;
  }

  return new Elysia({ prefix: "/projects/:id" })
    .use(sessionGuard(resolveSession))
    .resolve(async ({ user, params }) => {
      const project = await projects.get(user.id, params.id);
      if (!project) throw notFound("project");
      return { project };
    })
    .get(
      "/publication",
      async ({ project }) => {
        const current = await publications.get(project.id);
        return { publication: current ? toView(current) : null, suggestedSlug: current?.slug ?? (await freeName(project)) };
      },
      { params },
    )
    .post(
      "/publish",
      async ({ project, body, set }) => {
        const slug = body.slug ?? (await publications.get(project.id))?.slug ?? (await freeName(project));
        const problem = siteNameProblem(slug);
        if (problem) throw badRequest(SITE_NAME_MESSAGES[problem]);
        if (!(await runs.hasBuilt(project.id))) throw conflict("build something before you publish");
        set.status = 202;
        return begin(project, "publish", slug);
      },
      { params, body: t.Object({ slug: t.Optional(t.String({ maxLength: 100 })) }) },
    )
    .post(
      "/unpublish",
      async ({ project, set }) => {
        const current = await publications.get(project.id);
        if (!current?.url) throw conflict("this project is not published");
        set.status = 202;
        return begin(project, "unpublish", current.slug);
      },
      { params },
    );
};
