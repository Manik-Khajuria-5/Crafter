import type { KeyVault } from "@crafter/access";
import { ProviderRegistry } from "@crafter/agents";
import { projects, userSettings, type Database } from "@crafter/db";
import { isCoderModel } from "@crafter/shared";
import { eq } from "drizzle-orm";

export type OwnerModels = { ownerId: string; registry: ProviderRegistry; ownKey: boolean };

export type ModelsDeps = { db: Database; vault: Pick<KeyVault, "reveal">; env?: Record<string, string | undefined> };

export function createOwnerModels({ db, vault, env = process.env }: ModelsDeps) {
  return async (projectId: string): Promise<OwnerModels> => {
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
    return { ownerId, registry, ownKey: apiKey !== null };
  };
}
