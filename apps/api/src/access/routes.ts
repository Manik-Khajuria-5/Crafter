import type { AccessService } from "@crafter/access";
import { Elysia } from "elysia";
import { sessionGuard, type SessionResolver } from "../auth/guard";

export type AccessRouteDeps = { access: AccessService; resolveSession: SessionResolver };

export const accessRoutes = ({ access, resolveSession }: AccessRouteDeps) =>
  new Elysia({ prefix: "/access" }).use(sessionGuard(resolveSession)).get("/", async ({ user }) => ({ access: await access.stateFor(user) }));
