import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHarness, type Harness } from "../testing/harness";

let harness: Harness;

beforeEach(async () => {
  harness = await createHarness();
});

afterEach(() => harness.close());

describe("settings routes", () => {
  test("return the profile, the default model and the choices", async () => {
    const response = await harness.call("alice", "GET", "/settings");
    expect(response.status).toBe(200);
    expect(response.body.settings).toEqual({
      profile: { name: "Alice", email: "alice@example.com", image: null },
      preferredModel: "claude-sonnet-5-5",
    });
    expect(response.body.models.map((model: { id: string }) => model.id)).toContain("claude-opus-5-5");
  });

  test("update the name and model independently", async () => {
    await harness.call("alice", "PATCH", "/settings", { preferredModel: "claude-opus-5-5" });
    const renamed = await harness.call("alice", "PATCH", "/settings", { name: "Alice L." });
    expect(renamed.body.settings).toMatchObject({ profile: { name: "Alice L." }, preferredModel: "claude-opus-5-5" });
    const reset = await harness.call("alice", "PATCH", "/settings", { preferredModel: null });
    expect(reset.body.settings.preferredModel).toBe("claude-sonnet-5-5");
    expect((await harness.call("bob", "GET", "/settings")).body.settings.profile.name).toBe("Bob");
  });

  test("reject unknown models and empty names", async () => {
    expect((await harness.call("alice", "PATCH", "/settings", { preferredModel: "gpt-9" })).status).toBe(400);
    expect((await harness.call("alice", "PATCH", "/settings", { name: "" })).status).toBe(400);
    expect((await harness.call(null, "GET", "/settings")).status).toBe(401);
  });
});
