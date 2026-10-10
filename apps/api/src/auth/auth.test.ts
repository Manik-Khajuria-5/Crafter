import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createHarness, type Harness } from "../testing/harness";
import { authSessionResolver, createAuth } from "./auth";
import { fakeSessions } from "./guard";

const origin = "http://web.test";
let harness: Harness;
let app: Harness["app"];

beforeAll(async () => {
  harness = await createHarness((db) => {
    const auth = createAuth({ db, secret: "x".repeat(32), baseURL: "http://api.test", webOrigin: origin, canJoin: async (email) => email.endsWith("@example.com") });
    return { resolveSession: authSessionResolver(auth), authHandler: auth.handler };
  });
  app = harness.app;
});

afterAll(() => harness.close());

const post = (path: string, body: unknown) =>
  app.handle(new Request(`http://api.test${path}`, { method: "POST", headers: { "content-type": "application/json", origin }, body: JSON.stringify(body) }));

describe("email auth", () => {
  test("signs up, then reaches guarded routes with the session cookie", async () => {
    const signUp = await post("/api/auth/sign-up/email", { email: "ada@example.com", password: "correct-horse", name: "Ada" });
    expect(signUp.status).toBe(200);
    const cookie = signUp.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
    expect(cookie).toContain("session_token");

    const me = await app.handle(new Request("http://api.test/me", { headers: { cookie } }));
    expect(me.status).toBe(200);
    expect(await me.json()).toEqual({ user: { id: expect.any(String), email: "ada@example.com", name: "Ada" }, isAdmin: false });
  });

  test("turns away addresses that were not invited", async () => {
    const refused = await post("/api/auth/sign-up/email", { email: "eve@elsewhere.com", password: "correct-horse", name: "Eve" });
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ code: "INVITE_REQUIRED" });
  });

  test("rejects a wrong password and anonymous requests", async () => {
    expect((await post("/api/auth/sign-in/email", { email: "ada@example.com", password: "wrong-password" })).status).toBe(401);
    const me = await app.handle(new Request("http://api.test/me"));
    expect(me.status).toBe(401);
    expect(await me.json()).toEqual({ error: { code: "unauthorized", message: "sign in to continue" } });
  });
});

test("fakeSessions resolves bearer tokens for route tests", async () => {
  const resolve = fakeSessions({ t1: { id: "u1", email: "a@b.c", name: "A" } });
  expect(await resolve(new Headers({ authorization: "Bearer t1" }))).toMatchObject({ id: "u1" });
  expect(await resolve(new Headers({ authorization: "Bearer nope" }))).toBeNull();
  expect(await resolve(new Headers())).toBeNull();
});
