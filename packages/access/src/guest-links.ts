import { guestLinks, invites, users, type Database, type GuestLink } from "@crafter/db";
import { and, desc, eq, gt, lt, sql } from "drizzle-orm";
import { cleanEmail } from "./policy";

export type GuestLinkTerms = { label: string; stepLimit: number; accessHours: number; maxUses: number; expiresAt: Date };

export type RedeemResult = { ok: true; accessUntil: Date } | { ok: false; reason: "invalid" | "known" };

const HOUR_MS = 60 * 60_000;

const hashOf = (token: string) => new Bun.CryptoHasher("sha256").update(token).digest("hex");

const newToken = () => Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url");

class AlreadyKnown extends Error {}

export function createGuestLinks(db: Database) {
  return {
    async create(terms: GuestLinkTerms): Promise<{ link: GuestLink; token: string }> {
      const token = newToken();
      const [link] = await db.insert(guestLinks).values({ ...terms, tokenHash: hashOf(token) }).returning();
      return { link: link!, token };
    },

    list: (): Promise<GuestLink[]> => db.select().from(guestLinks).orderBy(desc(guestLinks.createdAt)),

    async revoke(id: string): Promise<boolean> {
      return (await db.update(guestLinks).set({ expiresAt: new Date() }).where(eq(guestLinks.id, id)).returning({ id: guestLinks.id })).length > 0;
    },

    async redeem(token: string, address: string, now = new Date()): Promise<RedeemResult> {
      const email = cleanEmail(address);
      const usable = and(eq(guestLinks.tokenHash, hashOf(token)), gt(guestLinks.expiresAt, now), lt(guestLinks.uses, guestLinks.maxUses));
      try {
        return await db.transaction(async (tx): Promise<RedeemResult> => {
          const [link] = await tx.update(guestLinks).set({ uses: sql`${guestLinks.uses} + 1` }).where(usable).returning();
          if (!link) return { ok: false, reason: "invalid" };
          const accessUntil = new Date(now.getTime() + link.accessHours * HOUR_MS);
          const [user] = await tx.select({ id: users.id }).from(users).where(eq(sql`lower(${users.email})`, email));
          const [invite] = user
            ? []
            : await tx
                .insert(invites)
                .values({ email, tier: "guest", stepLimit: link.stepLimit, accessUntil, guestLinkId: link.id })
                .onConflictDoNothing()
                .returning({ email: invites.email });
          if (!invite) throw new AlreadyKnown();
          return { ok: true, accessUntil };
        });
      } catch (error) {
        if (error instanceof AlreadyKnown) return { ok: false, reason: "known" };
        throw error;
      }
    },
  };
}

export type GuestLinks = ReturnType<typeof createGuestLinks>;
