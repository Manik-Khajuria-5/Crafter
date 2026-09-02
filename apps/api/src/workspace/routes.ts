import { Elysia, t } from "elysia";
import { sessionGuard, type SessionResolver } from "../auth/guard";
import { HttpError, badRequest, notFound } from "../http/errors";
import type { ProjectRepository } from "../projects/repository";
import { COMMIT_SHA, WorkspaceFileMissingError, WorkspaceUnavailableError, cleanPath, type WorkspaceGateway } from "./gateway";

export type WorkspaceRouteDeps = { projects: ProjectRepository; workspaces: WorkspaceGateway; resolveSession: SessionResolver };

export const noSandbox = () =>
  new HttpError(409, "no_workspace", "this project has no running sandbox, send a prompt or go back to a version to start one");

export async function withWorkspace<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof WorkspaceUnavailableError) throw new HttpError(503, "workspace_unavailable", error.message);
    if (error instanceof WorkspaceFileMissingError) throw notFound("file");
    throw error;
  }
}

export const workspaceRoutes = ({ projects, workspaces, resolveSession }: WorkspaceRouteDeps) =>
  new Elysia({ prefix: "/projects/:id/files" })
    .use(sessionGuard(resolveSession))
    .resolve(async ({ user, params }) => {
      const project = await projects.get(user.id, params.id);
      if (!project) throw notFound("project");
      if (!project.sandboxId) throw noSandbox();
      return { sandboxId: project.sandboxId };
    })
    .get("/", async ({ sandboxId }) => ({ files: await withWorkspace(() => workspaces.files(sandboxId)) }), {
      params: t.Object({ id: t.String({ format: "uuid" }) }),
    })
    .get(
      "/content",
      async ({ sandboxId, query }) => {
        const path = cleanPath(query.path);
        if (!path) throw badRequest("path must be relative to the project root");
        return { path, content: await withWorkspace(() => workspaces.read(sandboxId, path)) };
      },
      { params: t.Object({ id: t.String({ format: "uuid" }) }), query: t.Object({ path: t.String({ minLength: 1 }) }) },
    )
    .get(
      "/diff",
      async ({ sandboxId, query }) => {
        if (query.commit && !COMMIT_SHA.test(query.commit)) throw badRequest("commit must be a git sha");
        return { diff: await withWorkspace(() => workspaces.diff(sandboxId, query.commit)) };
      },
      { params: t.Object({ id: t.String({ format: "uuid" }) }), query: t.Object({ commit: t.Optional(t.String()) }) },
    );
