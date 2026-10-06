import { afterEach, beforeEach, expect, test } from "bun:test";
import { createAccessService, createKeyVault } from "@crafter/access";
import { accessGrants, projects, userSettings, users, type DbHandle } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { createOwnerModels } from "./models";

let handle: DbHandle;
let projectId: string;

beforeEach(async () => {
  handle = await createTestDb();
  await handle.db.insert(users).values({ id: "u1", email: "a@example.com", name: "A" });
  await handle.db.insert(accessGrants).values({ userId: "u1", tier: "trial", stepLimit: 0 });
  const [project] = await handle.db.insert(projects).values({ ownerId: "u1", name: "P" }).returning();
  projectId = project!.id;
});

afterEach(() => handle.close());

function setup(env: Record<string, string>) {
  const access = createAccessService(handle.db, { mode: "open", trialSteps: 0, memberSteps: 1 });
  const vault = createKeyVault(handle.db, Buffer.alloc(32, 3).toString("base64"));
  const free: boolean[] = [];
  const spendStep: typeof access.spendStep = async (userId, options) => {
    free.push(options?.free ?? false);
    return access.spendStep(userId, { free: false, ...options }).then(() => false);
  };
  return { vault, free, modelsFor: createOwnerModels({ db: handle.db, vault, access: { spendStep }, env: { ANTHROPIC_API_KEY: "platform", ...env } }) };
}

const request = { model: "m", system: "", messages: [], maxTokens: 1 };

test("uses the model the owner picked unless the operator fixed one", async () => {
  await handle.db.insert(userSettings).values({ userId: "u1", preferredModel: "claude-opus-5-5" });
  const picked = await setup({}).modelsFor(projectId);
  expect(picked.forRole("coder").model).toBe("claude-opus-5-5");
  expect(picked.forRole("triage").model).toBe("claude-haiku-5-5");
  const fixed = await setup({ MODEL_CODER: "anthropic:claude-haiku-5-5" }).modelsFor(projectId);
  expect(fixed.forRole("coder").model).toBe("claude-haiku-5-5");
});

test("only calls that go to the owner's own account are free", async () => {
  const { vault, free, modelsFor } = setup({ OPENAI_COMPAT_API_KEY: "k", OPENAI_COMPAT_BASE_URL: "http://llm.test", MODEL_TESTER: "openai-compatible:small" });
  const call = async (role: "coder" | "tester") => (await modelsFor(projectId)).forRole(role).llm.complete(request).catch(() => undefined);
  await call("coder");
  await vault.save("u1", "sk-ant-own-key");
  await call("coder");
  await call("tester");
  expect(free).toEqual([false, true, false]);
});

test("a project that was deleted has no models", async () => {
  await expect(setup({}).modelsFor(crypto.randomUUID())).rejects.toThrow("no longer exists");
});
