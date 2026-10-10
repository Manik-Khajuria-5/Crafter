import type { AccessService, Admins, GuestLinks } from "@crafter/access";
import { startOfWindow, type GuestLink, type UsageRepository } from "@crafter/db";
import { Elysia, t } from "elysia";
import { sessionGuard, type SessionResolver } from "../auth/guard";
import { notFound } from "../http/errors";

export type AdminRouteDeps = {
  admins: Admins;
  usage: UsageRepository;
  access: AccessService;
  guestLinks: GuestLinks;
  webOrigin: string;
  resolveSession: SessionResolver;
};

const DAY_MS = 24 * 60 * 60_000;

const email = t.String({ format: "email", maxLength: 200 });
const days = t.Integer({ minimum: 1, maximum: 365 });
const steps = t.Integer({ minimum: 1, maximum: 1_000_000 });

const inDays = (count: number) => new Date(Date.now() + count * DAY_MS);

const toLink = ({ id, label, stepLimit, accessHours, maxUses, uses, expiresAt }: GuestLink) => ({ id, label, stepLimit, accessHours, maxUses, uses, expiresAt });

export const adminRoutes = ({ admins, usage, access, guestLinks, webOrigin, resolveSession }: AdminRouteDeps) =>
  new Elysia({ prefix: "/admin" })
    .use(sessionGuard(resolveSession))
    .onBeforeHandle(async ({ user }) => {
      if (!(await admins.isAdmin(user.id))) throw notFound("page");
    })
    .get(
      "/usage",
      async ({ query }) => {
        const window = query.days ?? 30;
        const since = startOfWindow(window);
        const [totals, daily, topUsers] = await Promise.all([usage.totals(since), usage.daily(window), usage.topUsers(since)]);
        return { totals, daily, topUsers };
      },
      { query: t.Object({ days: t.Optional(t.Integer({ minimum: 1, maximum: 90 })) }) },
    )
    .get("/invites", async () => ({ invites: await access.list() }))
    .post(
      "/invites",
      async ({ body, set }) => {
        set.status = 201;
        const terms = { ...(body.steps ? { stepLimit: body.steps } : {}), accessUntil: body.days ? inDays(body.days) : null };
        return { invite: await access.invite(body.email, terms) };
      },
      { body: t.Object({ email, steps: t.Optional(steps), days: t.Optional(days) }) },
    )
    .delete(
      "/invites/:email",
      async ({ params, set }) => {
        if (!(await access.revoke(params.email))) throw notFound("invite");
        set.status = 204;
      },
      { params: t.Object({ email }) },
    )
    .get("/guest-links", async () => ({ links: (await guestLinks.list()).map(toLink) }))
    .post(
      "/guest-links",
      async ({ body, set }) => {
        const { label, steps: stepLimit, hours: accessHours, uses: maxUses } = body;
        const { link, token } = await guestLinks.create({ label, stepLimit, accessHours, maxUses, expiresAt: inDays(body.days) });
        set.status = 201;
        return { link: toLink(link), url: `${webOrigin}/join?token=${token}` };
      },
      {
        body: t.Object({
          label: t.String({ minLength: 1, maxLength: 80 }),
          steps,
          hours: t.Integer({ minimum: 1, maximum: 24 * 365 }),
          uses: t.Integer({ minimum: 1, maximum: 1_000 }),
          days,
        }),
      },
    )
    .delete(
      "/guest-links/:id",
      async ({ params, set }) => {
        if (!(await guestLinks.revoke(params.id))) throw notFound("guest link");
        set.status = 204;
      },
      { params: t.Object({ id: t.String({ format: "uuid" }) }) },
    );
