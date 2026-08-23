import type { ProjectLock } from "@crafter/queue";
import { Elysia, t } from "elysia";
import { sessionGuard, type SessionResolver } from "../auth/guard";
import { HttpError, conflict, notFound } from "../http/errors";
import type { ProjectRepository } from "../projects/repository";
import type { WorkspaceGateway } from "./gateway";
import { withWorkspace } from "./routes";

export type PreviewRouteDeps = { projects: ProjectRepository; workspaces: WorkspaceGateway; lock: ProjectLock; resolveSession: SessionResolver };

const params = t.Object({ id: t.String({ format: "uuid" }) });

export const previewRoutes = ({ projects, workspaces, lock, resolveSession }: PreviewRouteDeps) =>
  new Elysia({ prefix: "/projects/:id/preview" })
    .use(sessionGuard(resolveSession))
    .resolve(async ({ user, params }) => {
      const project = await projects.get(user.id, params.id);
      if (!project) throw notFound("project");
      if (!project.sandboxId) throw new HttpError(409, "no_workspace", "this project has no preview yet");
      return { project, sandboxId: project.sandboxId };
    })
    .get("/", async ({ sandboxId }) => ({ preview: await withWorkspace(() => workspaces.previewStatus(sandboxId)) }), { params })
    .post(
      "/restart",
      async ({ project, sandboxId }) => {
        if (await lock.holder(project.id)) throw conflict("wait for the current build to finish before restarting the preview");
        const preview = await withWorkspace(() => workspaces.restartPreview(sandboxId));
        if (preview.running && preview.url !== project.previewUrl) await projects.setPreviewUrl(project.id, preview.url);
        return { preview };
      },
      { params },
    );
