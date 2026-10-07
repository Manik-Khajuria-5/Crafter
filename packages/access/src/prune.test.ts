import { expect, test } from "bun:test";
import { contextMessages, guestLinks, invites, projects, runs, sessions, users } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { pruneExpired } from "./prune";

const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60_000);

test("removes only what expired long enough ago", async () => {
  const { db, close } = await createTestDb();
  await db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
  await db.insert(sessions).values([-1, 1].map((days) => ({ id: `s${days}`, token: `t${days}`, userId: "u1", expiresAt: daysFromNow(days) })));
  const link = { label: "x", stepLimit: 1, accessHours: 1, maxUses: 1 };
  await db.insert(guestLinks).values([-40, -10].map((days) => ({ ...link, tokenHash: `h${days}`, expiresAt: daysFromNow(days) })));
  await db.insert(invites).values([
    { email: "old@x.c", tier: "guest", stepLimit: 1, accessUntil: daysFromNow(-40) },
    { email: "member@x.c", tier: "member", stepLimit: 1, accessUntil: daysFromNow(-40) },
  ]);
  const [project] = await db.insert(projects).values({ ownerId: "u1", name: "P" }).returning();
  const finished = { projectId: project!.id, prompt: "go", status: "COMPLETED" as const, finishedAt: daysFromNow(-40) };
  const rows = await db.insert(runs).values([finished, { projectId: project!.id, prompt: "go" }]).returning();
  await db.insert(contextMessages).values(rows.map(({ id }) => ({ runId: id, seq: 1, role: "user" as const, content: [] })));

  const expected = { sessions: 1, verifications: 0, guestInvites: 1, guestLinks: 1, contextMessages: 1 };
  expect(await pruneExpired(db, { dryRun: true })).toEqual(expected);
  expect(await db.select().from(sessions)).toHaveLength(2);
  expect(await pruneExpired(db)).toEqual(expected);
  expect((await db.select().from(invites)).map(({ email }) => email)).toEqual(["member@x.c"]);
  expect((await db.select().from(contextMessages)).map(({ runId }) => runId)).toEqual([rows[1]!.id]);
  expect(await pruneExpired(db)).toMatchObject({ sessions: 0, guestLinks: 0 });
  await close();
});
