import { expect, test } from "bun:test";
import { accessGrants } from "@crafter/db";
import { createHarness } from "../testing/harness";

test("runs stop when steps are used up, return with an own key, and end for good on expiry", async () => {
  const harness = await createHarness({ checkKey: async () => true });
  const projectId = (await harness.call("alice", "POST", "/projects", { name: "Todo" })).body.project.id;
  const run = () => harness.call("alice", "POST", `/projects/${projectId}/runs`, { prompt: "go" });
  await harness.db.insert(accessGrants).values({ userId: "user-alice", tier: "guest", stepLimit: 5, stepsUsed: 5 });
  const refused = await run();
  expect(refused).toMatchObject({ status: 403, body: { error: { code: "access_ended" } } });
  expect(harness.queue.jobs).toEqual([]);

  await harness.call("alice", "POST", "/settings/key", { apiKey: "sk-ant-0123456789-good" });
  expect((await harness.call("alice", "GET", "/access")).body.access).toMatchObject({ ownKey: true, ended: null, stepsLeft: 0 });
  expect((await run()).status).toBe(201);

  await harness.db.update(accessGrants).set({ expiresAt: new Date(Date.now() - 1) });
  expect((await harness.call("alice", "GET", "/access")).body.access.ended).toBe("expired");
  expect((await run()).status).toBe(403);
  await harness.close();
});
