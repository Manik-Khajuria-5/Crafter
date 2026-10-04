import type { AccessService, GuestLinks, RedeemResult } from "@crafter/access";
import { Elysia, t } from "elysia";
import { HttpError } from "../http/errors";
import { sessionGuard, type SessionResolver } from "../auth/guard";

export type AccessRouteDeps = { access: AccessService; guestLinks: GuestLinks; resolveSession: SessionResolver };

type Refusal = Extract<RedeemResult, { ok: false }>["reason"];

const REFUSALS: Record<Refusal, HttpError> = {
  invalid: new HttpError(410, "guest_link_invalid", "this guest link has expired or was already used"),
  known: new HttpError(409, "already_invited", "this address already has access, sign in or create your account"),
};

const redeemBody = t.Object({ token: t.String({ minLength: 20, maxLength: 100 }), email: t.String({ format: "email", maxLength: 200 }) });

export const accessRoutes = ({ access, guestLinks, resolveSession }: AccessRouteDeps) =>
  new Elysia({ prefix: "/access" })
    .post(
      "/guest",
      async ({ body, set }) => {
        const result = await guestLinks.redeem(body.token, body.email);
        if (!result.ok) throw REFUSALS[result.reason];
        set.status = 201;
        return { accessUntil: result.accessUntil };
      },
      { body: redeemBody },
    )
    .use(sessionGuard(resolveSession))
    .get("/", async ({ user }) => ({ access: await access.stateFor(user) }));
