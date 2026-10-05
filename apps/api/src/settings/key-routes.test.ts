import { expect, test } from "bun:test";
import { createHarness } from "../testing/harness";

test("checks a key, stores it sealed and never returns it", async () => {
  const harness = await createHarness({ checkKey: async (apiKey) => apiKey.endsWith("good") });
  const save = (apiKey: string) => harness.call("alice", "POST", "/settings/key", { apiKey });
  expect((await harness.call("alice", "GET", "/settings/key")).body).toEqual({ key: null, available: true });
  expect((await save("not-a-key-at-all-but-long")).status).toBe(400);
  expect((await save("sk-ant-0123456789-bad")).body.error.message).toContain("did not accept");
  const saved = await save(" sk-ant-0123456789-good ");
  expect(saved.body.key).toEqual({ hint: "good", savedAt: expect.any(String) });
  expect((await harness.call("bob", "GET", "/settings/key")).body.key).toBeNull();
  expect((await harness.call("alice", "DELETE", "/settings/key")).body.key).toBeNull();
  await harness.close();
});
