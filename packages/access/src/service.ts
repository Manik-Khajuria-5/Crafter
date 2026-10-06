import { accessGrants, invites, users, type AccessGrant, type Database, type Invite } from "@crafter/db";
import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { cleanEmail, stateOf, type AccessPolicy, type AccessState } from "./policy";

export type Member = { id: string; email: string };

export type InviteTerms = { stepLimit?: number; accessUntil?: Date | null };

const grantFrom = ({ tier, stepLimit, accessUntil }: Invite) => ({ tier, stepLimit, expiresAt: accessUntil });

export function createAccessService(db: Database, policy: AccessPolicy) {
  async function inviteFor(email: string): Promise<Invite | undefined> {
    const [invite] = await db.select().from(invites).where(eq(invites.email, cleanEmail(email)));
    return invite;
  }

  async function grantFor(userId: string): Promise<AccessGrant | undefined> {
    const [grant] = await db.select().from(accessGrants).where(eq(accessGrants.userId, userId));
    return grant;
  }

  return {
    async canJoin(email: string): Promise<boolean> {
      return policy.mode === "open" || (await inviteFor(email)) !== undefined;
    },

    async stateFor({ id, email }: Member): Promise<AccessState> {
      const existing = await grantFor(id);
      if (existing) return stateOf(existing);
      const invite = await inviteFor(email);
      const terms = invite ? grantFrom(invite) : { tier: "trial" as const, stepLimit: policy.trialSteps, expiresAt: null };
      await db.insert(accessGrants).values({ userId: id, ...terms }).onConflictDoNothing();
      return stateOf((await grantFor(id))!);
    },

    async spendStep(userId: string, { free = false } = {}): Promise<boolean> {
      const current = and(eq(accessGrants.userId, userId), or(isNull(accessGrants.expiresAt), gt(accessGrants.expiresAt, sql`now()`)));
      if (free) return (await db.select({ id: accessGrants.userId }).from(accessGrants).where(current)).length > 0;
      const paid = await db
        .update(accessGrants)
        .set({ stepsUsed: sql`${accessGrants.stepsUsed} + 1` })
        .where(and(current, lt(accessGrants.stepsUsed, accessGrants.stepLimit)))
        .returning({ id: accessGrants.userId });
      return paid.length > 0;
    },

    async invite(address: string, terms: InviteTerms = {}): Promise<Invite> {
      const email = cleanEmail(address);
      const values = { tier: "member" as const, stepLimit: terms.stepLimit ?? policy.memberSteps, accessUntil: terms.accessUntil ?? null };
      return db.transaction(async (tx) => {
        const [invite] = await tx.insert(invites).values({ email, ...values }).onConflictDoUpdate({ target: invites.email, set: values }).returning();
        const [user] = await tx.select({ id: users.id }).from(users).where(eq(sql`lower(${users.email})`, email));
        if (user) {
          const grant = grantFrom(invite!);
          await tx.insert(accessGrants).values({ userId: user.id, ...grant }).onConflictDoUpdate({ target: accessGrants.userId, set: grant });
        }
        return invite!;
      });
    },

    async revoke(address: string): Promise<boolean> {
      const email = cleanEmail(address);
      return db.transaction(async (tx) => {
        const removed = await tx.delete(invites).where(eq(invites.email, email)).returning({ email: invites.email });
        const [user] = await tx.select({ id: users.id }).from(users).where(eq(sql`lower(${users.email})`, email));
        if (user) {
          const ended = { expiresAt: new Date() };
          const closed = { userId: user.id, tier: "trial" as const, stepLimit: 0, ...ended };
          await tx.insert(accessGrants).values(closed).onConflictDoUpdate({ target: accessGrants.userId, set: ended });
        }
        return removed.length > 0 || user !== undefined;
      });
    },

    list: (): Promise<Invite[]> => db.select().from(invites).orderBy(invites.createdAt),
  };
}

export type AccessService = ReturnType<typeof createAccessService>;
