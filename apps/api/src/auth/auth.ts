import { accounts, sessions, users, verifications, type Database } from "@crafter/db";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { SessionResolver } from "./guard";

export type GoogleCredentials = { clientId: string; clientSecret: string };

export type AuthOptions = {
  db: Database;
  secret: string;
  baseURL: string;
  webOrigin: string;
  google?: GoogleCredentials;
  canJoin?: (email: string) => Promise<boolean>;
};

export const INVITE_REQUIRED = "INVITE_REQUIRED";

export function createAuth(options: AuthOptions) {
  return betterAuth({
    database: drizzleAdapter(options.db, {
      provider: "pg",
      usePlural: true,
      schema: { users, sessions, accounts, verifications },
    }),
    secret: options.secret,
    baseURL: options.baseURL,
    basePath: "/api/auth",
    trustedOrigins: [options.webOrigin],
    emailAndPassword: { enabled: true, minPasswordLength: 8, autoSignIn: true },
    socialProviders: options.google ? { google: options.google } : {},
    databaseHooks: {
      user: {
        create: {
          async before(user) {
            if (options.canJoin && !(await options.canJoin(user.email))) {
              throw new APIError("FORBIDDEN", { code: INVITE_REQUIRED, message: "Crafter is invite only right now. Ask for an invite or a guest link." });
            }
          },
        },
      },
    },
    advanced: { database: { generateId: () => crypto.randomUUID() } },
  });
}

export type Auth = ReturnType<typeof createAuth>;

export function authSessionResolver(auth: Auth): SessionResolver {
  return async (headers) => {
    const session = await auth.api.getSession({ headers });
    if (!session) return null;
    return { id: session.user.id, email: session.user.email, name: session.user.name };
  };
}
