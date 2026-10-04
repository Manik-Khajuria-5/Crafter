import { afterEach, beforeEach, expect, test } from "bun:test";
import { guestLinks, users, type DbHandle } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { createGuestLinks, type GuestLinkTerms } from "./guest-links";
import { createAccessService } from "./service";

const HOUR_MS = 60 * 60_000;

let handle: DbHandle;

beforeEach(async () => {
  handle = await createTestDb();
});

afterEach(() => handle.close());

const terms = (changes: Partial<GuestLinkTerms> = {}): GuestLinkTerms => ({ label: "demo day", stepLimit: 30, accessHours: 48, maxUses: 2, expiresAt: new Date(Date.now() + HOUR_MS), ...changes });

test("a guest link lets a new address join for a limited time", async () => {
  const links = createGuestLinks(handle.db);
  const access = createAccessService(handle.db, { mode: "invite", trialSteps: 5, memberSteps: 100 });
  const { link, token } = await links.create(terms());
  expect(link.tokenHash).not.toContain(token);
  expect(await links.redeem(token, "Guest@Example.com")).toEqual({ ok: true, accessUntil: expect.any(Date) });
  expect(await access.canJoin("guest@example.com")).toBe(true);
  await handle.db.insert(users).values({ id: "g1", email: "guest@example.com", name: "Guest" });
  const state = await access.stateFor({ id: "g1", email: "guest@example.com" });
  expect(state).toMatchObject({ tier: "guest", stepsLeft: 30, ended: null });
  expect(state.expiresAt!.getTime() - Date.now()).toBeGreaterThan(47 * HOUR_MS);
});

test("a known address does not use up the link or change its access", async () => {
  const links = createGuestLinks(handle.db);
  const { token } = await links.create(terms());
  await handle.db.insert(users).values({ id: "u1", email: "Ada@example.com", name: "Ada" });
  expect(await links.redeem(token, "ada@example.com")).toEqual({ ok: false, reason: "known" });
  const [link] = await handle.db.select().from(guestLinks);
  expect(link?.uses).toBe(0);
});

test("links stop working when used up, expired, revoked or wrong", async () => {
  const links = createGuestLinks(handle.db);
  const invalid = { ok: false, reason: "invalid" } as const;
  const single = await links.create(terms({ maxUses: 1 }));
  expect((await links.redeem(single.token, "a@example.com")).ok).toBe(true);
  expect(await links.redeem(single.token, "b@example.com")).toEqual(invalid);
  const old = await links.create(terms({ expiresAt: new Date(Date.now() - 1) }));
  expect(await links.redeem(old.token, "c@example.com")).toEqual(invalid);
  const revoked = await links.create(terms());
  expect(await links.revoke(revoked.link.id)).toBe(true);
  expect(await links.redeem(revoked.token, "d@example.com")).toEqual(invalid);
  expect(await links.redeem("not-a-real-token-at-all", "e@example.com")).toEqual(invalid);
});
