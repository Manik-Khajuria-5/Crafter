import { CODER_MODELS } from "@crafter/shared";
import { Elysia, t } from "elysia";
import { sessionGuard, type SessionResolver } from "../auth/guard";
import { notFound } from "../http/errors";
import type { SettingsRepository } from "./repository";

export type SettingsRouteDeps = { settings: SettingsRepository; resolveSession: SessionResolver };

const model = t.Union(CODER_MODELS.map(({ id }) => t.Literal(id)));

export const settingsRoutes = ({ settings, resolveSession }: SettingsRouteDeps) =>
  new Elysia({ prefix: "/settings" })
    .use(sessionGuard(resolveSession))
    .get("/", async ({ user }) => {
      const found = await settings.get(user.id);
      if (!found) throw notFound("user");
      return { settings: found, models: CODER_MODELS };
    })
    .patch(
      "/",
      async ({ user, body }) => {
        const updated = await settings.update(user.id, body);
        if (!updated) throw notFound("user");
        return { settings: updated };
      },
      {
        body: t.Object({
          name: t.Optional(t.String({ minLength: 1, maxLength: 80 })),
          preferredModel: t.Optional(t.Nullable(model)),
        }),
      },
    );
