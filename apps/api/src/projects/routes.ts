import type { PublicationRepository } from "@crafter/db";
import { Elysia, t } from "elysia";
import { sessionGuard, type SessionResolver } from "../auth/guard";
import { conflict, notFound } from "../http/errors";
import type { ProjectRepository } from "./repository";

const name = t.String({ minLength: 1, maxLength: 120 });
const description = t.String({ maxLength: 2_000 });
const params = t.Object({ id: t.String({ format: "uuid" }) });

export type ProjectRouteDeps = { projects: ProjectRepository; publications: PublicationRepository; resolveSession: SessionResolver };

export const projectRoutes = ({ projects, publications, resolveSession }: ProjectRouteDeps) =>
  new Elysia({ prefix: "/projects" })
    .use(sessionGuard(resolveSession))
    .get("/", async ({ user }) => ({ projects: await projects.list(user.id) }))
    .post(
      "/",
      async ({ user, body, set }) => {
        set.status = 201;
        return { project: await projects.create(user.id, body) };
      },
      { body: t.Object({ name, description: t.Optional(description) }) },
    )
    .get(
      "/:id",
      async ({ user, params: { id } }) => {
        const project = await projects.get(user.id, id);
        if (!project) throw notFound("project");
        return { project };
      },
      { params },
    )
    .patch(
      "/:id",
      async ({ user, params: { id }, body }) => {
        const project = await projects.update(user.id, id, body);
        if (!project) throw notFound("project");
        return { project };
      },
      { params, body: t.Object({ name: t.Optional(name), description: t.Optional(t.Nullable(description)), starred: t.Optional(t.Boolean()) }) },
    )
    .delete(
      "/:id",
      async ({ user, params: { id }, set }) => {
        if (!(await projects.get(user.id, id))) throw notFound("project");
        const publication = await publications.get(id);
        if (publication?.url || publication?.status === "PENDING") throw conflict("unpublish this project before you delete it");
        if (!(await projects.remove(user.id, id))) throw notFound("project");
        set.status = 204;
      },
      { params },
    );
