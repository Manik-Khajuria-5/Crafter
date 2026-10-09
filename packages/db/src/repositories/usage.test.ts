import { afterEach, beforeEach, expect, test } from "bun:test";
import type { DbHandle } from "../client";
import { accessGrants, events, projects, runs, users } from "../schema";
import { createTestDb } from "../testing";
import { createUsageRepository, startOfWindow, type UsageRepository } from "./usage";

const now = new Date("2026-10-09T15:00:00Z");
const at = (day: number, hour = 12) => new Date(Date.UTC(2026, 9, day, hour));

let handle: DbHandle;
let usage: UsageRepository;

beforeEach(async () => {
  handle = await createTestDb();
  usage = createUsageRepository(handle.db);
  const { db } = handle;
  await db.insert(users).values(["ada", "bob", "idle"].map((id) => ({ id, email: `${id}@x.c`, name: id })));
  await db.insert(accessGrants).values({ userId: "ada", tier: "member", stepLimit: 10, stepsUsed: 4 });
  const owned = await db.insert(projects).values(["ada", "bob"].map((ownerId) => ({ ownerId, name: "P" }))).returning();
  const [first, second] = owned.map(({ id }) => id) as [string, string];
  const inserted = await db
    .insert(runs)
    .values([
      { projectId: first, prompt: "a", status: "COMPLETED", createdAt: at(9) },
      { projectId: first, prompt: "b", status: "FAILED", createdAt: at(8, 0) },
      { projectId: second, prompt: "c", status: "COMPLETED", createdAt: at(8, 23) },
      { projectId: second, prompt: "old", status: "COMPLETED", createdAt: at(1) },
    ])
    .returning();
  const spend = (index: number, seq: number, costUsd: number, createdAt: Date) => ({
    runId: inserted[index]!.id,
    seq,
    type: "usage",
    payload: { type: "usage", inputTokens: 100, outputTokens: 10, costUsd },
    createdAt,
  });
  await db.insert(events).values([spend(0, 1, 0.5, at(9)), spend(0, 2, 0.25, at(9)), spend(2, 1, 0.1, at(8)), spend(3, 1, 9, at(1))]);
  await db.insert(events).values({ runId: inserted[0]!.id, seq: 3, type: "assistant_text", payload: { text: "hi" }, createdAt: at(9) });
});

afterEach(() => handle.close());

test("adds up runs, tokens and cost inside the window", async () => {
  const totals = await usage.totals(startOfWindow(3, now));
  expect(totals).toMatchObject({ users: 3, projects: 2, publishedSites: 0, runs: { COMPLETED: 2, FAILED: 1 }, tokens: 330 });
  expect(totals.costUsd).toBeCloseTo(0.85);
});

test("fills quiet days with zeros", async () => {
  const days = await usage.daily(3, now);
  expect(days.map(({ day, runs: started, failed }) => [day, started, failed])).toEqual([
    ["2026-10-07", 0, 0],
    ["2026-10-08", 2, 1],
    ["2026-10-09", 1, 0],
  ]);
  expect(days[2]).toMatchObject({ tokens: 220, costUsd: 0.75 });
});

test("ranks active users by cost without counting runs twice", async () => {
  const top = await usage.topUsers(startOfWindow(3, now));
  expect(top).toEqual([
    { id: "ada", email: "ada@x.c", name: "ada", tier: "member", stepsUsed: 4, runs: 2, costUsd: 0.75 },
    { id: "bob", email: "bob@x.c", name: "bob", tier: null, stepsUsed: 0, runs: 1, costUsd: 0.1 },
  ]);
  expect(await usage.topUsers(startOfWindow(3, now), 1)).toHaveLength(1);
});
