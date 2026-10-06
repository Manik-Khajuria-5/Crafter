import { afterEach, beforeEach, expect, test } from "bun:test";
import { createGuestLinks } from "@crafter/access";
import { createHarness, type Harness } from "../testing/harness";

let harness: Harness;

beforeEach(async () => {
  harness = await createHarness();
});

afterEach(() => harness.close());

test("shows the signed-in user what access they have left", async () => {
  expect((await harness.call(null, "GET", "/access")).status).toBe(401);
  const { body } = await harness.call("alice", "GET", "/access");
  expect(body.access).toEqual({ tier: "trial", stepLimit: 20, stepsLeft: 20, expiresAt: null, ended: null, ownKey: false });
});

test("redeems guest links without a session", async () => {
  const { token } = await createGuestLinks(harness.db).create({ label: "x", stepLimit: 5, accessHours: 1, maxUses: 1, expiresAt: new Date(Date.now() + 60_000) });
  const redeem = (email: string) => harness.call(null, "POST", "/access/guest", { token, email });
  expect((await redeem("not an email")).status).toBe(400);
  expect((await redeem("alice@example.com")).body.error.code).toBe("already_invited");
  expect((await redeem("guest@example.com")).status).toBe(201);
  expect((await redeem("late@example.com")).body.error.code).toBe("guest_link_invalid");
});
