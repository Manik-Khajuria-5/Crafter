import type { AccessService, KeyVault } from "@crafter/access";
import { ProviderRegistry, withBudget, withObserver, type RoleRegistry } from "@crafter/agents";
import { projects, userSettings, type Database } from "@crafter/db";
import { isCoderModel, type CallObserver } from "@crafter/shared";
import { eq } from "drizzle-orm";

export type ModelsDeps = { db: Database; vault: Pick<KeyVault, "reveal">; access: Pick<AccessService, "spendStep">; env?: Record<string, string | undefined> };

export function createOwnerModels({ db, vault, access, env = process.env }: ModelsDeps) {
  return async (projectId: string, observe: CallObserver = () => undefined): Promise<RoleRegistry> => {
    const [owner] = await db
      .select({ ownerId: projects.ownerId, preferred: userSettings.preferredModel })
      .from(projects)
      .leftJoin(userSettings, eq(userSettings.userId, projects.ownerId))
      .where(eq(projects.id, projectId));
    if (!owner) throw new Error(`project ${projectId} no longer exists`);
    const { ownerId, preferred } = owner;
    const apiKey = await vault.reveal(ownerId);
    const choice = preferred && isCoderModel(preferred) ? { MODEL_CODER: `anthropic:${preferred}` } : {};
    const registry = ProviderRegistry.fromEnv({ ...choice, ...env, ...(apiKey ? { ANTHROPIC_API_KEY: apiKey } : {}) });
    return withBudget(withObserver(registry, observe), (provider) => access.spendStep(ownerId, { free: apiKey !== null && provider === "anthropic" }));
  };
}
