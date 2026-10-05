import type { KeyVault } from "@crafter/access";
import { Elysia, t } from "elysia";
import { sessionGuard, type SessionResolver } from "../auth/guard";
import { HttpError, badRequest } from "../http/errors";

export type KeyCheck = (apiKey: string) => Promise<boolean>;

export type KeyRouteDeps = { vault: KeyVault; checkKey: KeyCheck; resolveSession: SessionResolver };

export const checkAnthropicKey: KeyCheck = async (apiKey) => {
  const headers = { "x-api-key": apiKey, "anthropic-version": "2023-06-01" };
  const response = await fetch("https://api.anthropic.com/v1/models?limit=1", { headers, signal: AbortSignal.timeout(10_000) });
  if (response.status === 401 || response.status === 403) return false;
  if (!response.ok) throw new HttpError(503, "key_check_failed", "could not check the key right now, try again shortly");
  return true;
};

export const keyRoutes = ({ vault, checkKey, resolveSession }: KeyRouteDeps) =>
  new Elysia({ prefix: "/settings/key" })
    .use(sessionGuard(resolveSession))
    .get("/", async ({ user }) => ({ key: await vault.info(user.id), available: vault.available }))
    .post(
      "/",
      async ({ user, body }) => {
        if (!vault.available) throw new HttpError(503, "keys_unavailable", "this server cannot store keys");
        const apiKey = body.apiKey.trim();
        if (!(await checkKey(apiKey))) throw badRequest("Anthropic did not accept this key");
        await vault.save(user.id, apiKey);
        return { key: await vault.info(user.id), available: true };
      },
      { body: t.Object({ apiKey: t.String({ minLength: 20, maxLength: 300, pattern: "^\\s*sk-ant-[A-Za-z0-9_-]+\\s*$" }) }) },
    )
    .delete("/", async ({ user }) => {
      await vault.remove(user.id);
      return { key: null, available: vault.available };
    });
