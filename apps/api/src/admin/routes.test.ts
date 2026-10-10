import { afterEach, beforeEach, expect, test } from "bun:test";
import { createAdmins } from "@crafter/access";
import { createHarness, type Harness } from "../testing/harness";

let harness: Harness;

beforeEach(async () => {
  harness = await createHarness();
  await createAdmins(harness.db).set("Alice@example.com", true);
});

afterEach(() => harness.close());

test("looks like a missing page to everyone who is not an admin", async () => {
  for (const [method, path] of [["GET", "/admin/usage"], ["GET", "/admin/invites"], ["GET", "/admin/guest-links"], ["DELETE", "/admin/invites/a@b.co"]] as const) {
    expect((await harness.call("bob", method, path)).status).toBe(404);
    expect((await harness.call(null, method, path)).status).toBe(401);
  }
  expect((await harness.call("bob", "POST", "/admin/invites", { email: "bob@example.com" })).status).toBe(404);
  expect((await harness.call("bob", "GET", "/me")).body.isAdmin).toBe(false);
  expect((await harness.call("alice", "GET", "/me")).body.isAdmin).toBe(true);
});

test("reports usage for the chosen window", async () => {
  const { status, body } = await harness.call("alice", "GET", "/admin/usage?days=7");
  expect(status).toBe(200);
  expect(body.daily).toHaveLength(7);
  expect(body.totals).toMatchObject({ users: 2, runs: {}, costUsd: 0 });
  expect((await harness.call("alice", "GET", "/admin/usage?days=999")).status).toBe(400);
});

test("manages invites and guest links", async () => {
  expect((await harness.call("alice", "POST", "/admin/invites", { email: "new@example.com", steps: 50, days: 3 })).body.invite).toMatchObject({ email: "new@example.com", stepLimit: 50 });
  expect((await harness.call("alice", "GET", "/admin/invites")).body.invites).toHaveLength(1);
  expect((await harness.call("alice", "DELETE", "/admin/invites/new@example.com")).status).toBe(204);
  expect((await harness.call("alice", "DELETE", "/admin/invites/new@example.com")).status).toBe(404);

  const created = await harness.call("alice", "POST", "/admin/guest-links", { label: "demo", steps: 10, hours: 24, uses: 2, days: 7 });
  expect(created.body.url).toStartWith("http://web.test/join?token=");
  expect(created.body.link).not.toHaveProperty("tokenHash");
  expect((await harness.call("alice", "DELETE", `/admin/guest-links/${created.body.link.id}`)).status).toBe(204);
  const token = new URL(created.body.url).searchParams.get("token");
  expect((await harness.call(null, "POST", "/access/guest", { token, email: "g@example.com" })).status).toBe(410);
});
