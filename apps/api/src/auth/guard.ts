import { Elysia } from "elysia";
import { unauthorized } from "../http/errors";

export type SessionUser = { id: string; email: string; name: string };

export type SessionResolver = (headers: Headers) => Promise<SessionUser | null>;

export const sessionGuard = (resolveSession: SessionResolver) =>
  new Elysia({ name: "session-guard" }).resolve({ as: "scoped" }, async ({ request }) => {
    const user = await resolveSession(request.headers);
    if (!user) throw unauthorized();
    return { user };
  });

export const fakeSessions = (users: Record<string, SessionUser>): SessionResolver => async (headers) => {
  const token = headers.get("authorization")?.replace(/^Bearer /, "");
  return token ? (users[token] ?? null) : null;
};
