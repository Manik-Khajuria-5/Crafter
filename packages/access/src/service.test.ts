import { afterEach, beforeEach, expect, test } from "bun:test";
import { users, type DbHandle } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { createAccessService } from "./service";

const policy = { mode: "invite" as const, trialSteps: 10, memberSteps: 500 };
const ada = { id: "u1", email: "Ada@example.com" };

let handle: DbHandle;

beforeEach(async () => {
  handle = await createTestDb();
  await handle.db.insert(users).values({ ...ada, name: "Ada" });
});

afterEach(() => handle.close());

test("only invited addresses can join in invite mode", async () => {
  const access = createAccessService(handle.db, policy);
  expect(await access.canJoin("new@example.com")).toBe(false);
  await access.invite(" New@Example.com ");
  expect(await access.canJoin("new@example.com")).toBe(true);
  expect(await createAccessService(handle.db, { ...policy, mode: "open" }).canJoin("anyone@example.com")).toBe(true);
});

test("an invite upgrades a trial and revoking it ends access", async () => {
  const access = createAccessService(handle.db, policy);
  expect(await access.stateFor(ada)).toMatchObject({ tier: "trial", stepsLeft: 10, ended: null });
  await access.invite("ada@example.com", { stepLimit: 40 });
  expect(await access.stateFor(ada)).toMatchObject({ tier: "member", stepsLeft: 40, expiresAt: null });
  expect(await access.revoke("ada@example.com")).toBe(true);
  expect(await access.stateFor(ada)).toMatchObject({ ended: "expired" });
  expect(await access.revoke("nobody@example.com")).toBe(false);
});
