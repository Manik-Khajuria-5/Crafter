import { afterEach, beforeEach, expect, test } from "bun:test";
import { accessGrants, users, type DbHandle } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { createAccessService, type AccessService } from "./service";

let handle: DbHandle;
let access: AccessService;

const grant = (stepLimit: number, expiresAt: Date | null = null) => handle.db.insert(accessGrants).values({ userId: "u1", tier: "trial", stepLimit, expiresAt });

beforeEach(async () => {
  handle = await createTestDb();
  access = createAccessService(handle.db, { mode: "open", trialSteps: 3, memberSteps: 100 });
  await handle.db.insert(users).values({ id: "u1", email: "a@example.com", name: "A" });
});

afterEach(() => handle.close());

test("parallel agents can never spend more than the limit", async () => {
  await grant(20);
  const results = await Promise.all(Array.from({ length: 60 }, () => access.spendStep("u1")));
  expect(results.filter(Boolean)).toHaveLength(20);
  const [row] = await handle.db.select().from(accessGrants);
  expect(row?.stepsUsed).toBe(20);
});

test("refuses when there is no grant or it has expired", async () => {
  expect(await access.spendStep("u1")).toBe(false);
  expect(await access.spendStep("u1", { free: true })).toBe(false);
  await grant(20, new Date(Date.now() - 1_000));
  expect(await access.spendStep("u1")).toBe(false);
  expect(await access.spendStep("u1", { free: true })).toBe(false);
});

test("calls on the user's own key are free and work without steps", async () => {
  await grant(1);
  expect(await access.spendStep("u1")).toBe(true);
  expect(await access.spendStep("u1")).toBe(false);
  expect(await access.spendStep("u1", { free: true })).toBe(true);
  expect(await access.stateFor({ id: "u1", email: "a@example.com" })).toMatchObject({ stepsLeft: 0, ended: "used_up" });
});
