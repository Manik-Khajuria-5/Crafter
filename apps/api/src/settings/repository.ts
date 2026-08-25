import { userSettings, users, type Database } from "@crafter/db";
import { DEFAULT_CODER_MODEL, isCoderModel, type CoderModel } from "@crafter/shared";
import { eq } from "drizzle-orm";

export type Settings = {
  profile: { name: string; email: string; image: string | null };
  preferredModel: CoderModel;
};

export type SettingsPatch = { name?: string | undefined; preferredModel?: CoderModel | null | undefined };

export function createSettingsRepository(db: Database) {
  async function get(userId: string): Promise<Settings | undefined> {
    const [row] = await db
      .select({ name: users.name, email: users.email, image: users.image, preferredModel: userSettings.preferredModel })
      .from(users)
      .leftJoin(userSettings, eq(userSettings.userId, users.id))
      .where(eq(users.id, userId));
    if (!row) return undefined;
    const model = row.preferredModel && isCoderModel(row.preferredModel) ? row.preferredModel : DEFAULT_CODER_MODEL;
    return { profile: { name: row.name, email: row.email, image: row.image }, preferredModel: model };
  }

  return {
    get,

    async update(userId: string, patch: SettingsPatch): Promise<Settings | undefined> {
      await db.transaction(async (tx) => {
        if (patch.name !== undefined) await tx.update(users).set({ name: patch.name }).where(eq(users.id, userId));
        if (patch.preferredModel !== undefined) {
          await tx
            .insert(userSettings)
            .values({ userId, preferredModel: patch.preferredModel })
            .onConflictDoUpdate({ target: userSettings.userId, set: { preferredModel: patch.preferredModel } });
        }
      });
      return get(userId);
    },
  };
}

export type SettingsRepository = ReturnType<typeof createSettingsRepository>;
