import { userKeys, type Database } from "@crafter/db";
import { eq } from "drizzle-orm";
import { SecretBox, SecretBoxError } from "./secret-box";

export type KeyInfo = { hint: string; savedAt: Date };

export function createKeyVault(db: Database, encryptionKey: string | undefined) {
  const box = encryptionKey ? new SecretBox(encryptionKey) : undefined;
  const ofUser = (userId: string) => eq(userKeys.userId, userId);

  return {
    available: box !== undefined,

    async info(userId: string): Promise<KeyInfo | null> {
      const [row] = await db.select({ hint: userKeys.hint, savedAt: userKeys.updatedAt }).from(userKeys).where(ofUser(userId));
      return row ?? null;
    },

    async save(userId: string, apiKey: string): Promise<void> {
      if (!box) throw new SecretBoxError("no encryption key is configured");
      const values = { sealedKey: box.seal(apiKey, userId), hint: apiKey.slice(-4) };
      await db.insert(userKeys).values({ userId, ...values }).onConflictDoUpdate({ target: userKeys.userId, set: values });
    },

    async reveal(userId: string): Promise<string | null> {
      const [row] = await db.select({ sealedKey: userKeys.sealedKey }).from(userKeys).where(ofUser(userId));
      if (!row) return null;
      if (!box) throw new SecretBoxError("no encryption key is configured");
      return box.open(row.sealedKey, userId);
    },

    async remove(userId: string): Promise<void> {
      await db.delete(userKeys).where(ofUser(userId));
    },
  };
}

export type KeyVault = ReturnType<typeof createKeyVault>;
