import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import type { Database } from "../client";
import { accessGrants, events, projects, publications, runs, users, type AccessTier, type RunStatusValue } from "../schema";

export type UsageTotals = { users: number; projects: number; publishedSites: number; runs: Partial<Record<RunStatusValue, number>>; tokens: number; costUsd: number };

export type UsageDay = { day: string; runs: number; failed: number; tokens: number; costUsd: number };

export type UserUsage = { id: string; email: string; name: string; tier: AccessTier | null; stepsUsed: number; runs: number; costUsd: number };

const amount = (key: string) => sql`(${events.payload} ->> ${sql.raw(`'${key}'`)})::float8`;
const total = (value: ReturnType<typeof amount>) => sql<number>`coalesce(sum(${value}), 0)::float8`.mapWith(Number);

const spent = () => ({ tokens: total(sql`${amount("inputTokens")} + ${amount("outputTokens")}`), costUsd: total(amount("costUsd")) });

const DAY_MS = 24 * 60 * 60_000;
const dayOf = (date: Date) => date.toISOString().slice(0, 10);

export const startOfWindow = (days: number, now = new Date()): Date => new Date(Date.parse(dayOf(now)) - (days - 1) * DAY_MS);

export function createUsageRepository(db: Database) {
  const usageSince = (since: Date) => and(eq(events.type, "usage"), gte(events.createdAt, since));
  const rows = async (table: typeof users | typeof projects) => (await db.select({ rows: count() }).from(table))[0]?.rows ?? 0;

  return {
    async totals(since: Date): Promise<UsageTotals> {
      const [people, built, [sites], outcomes, [usage]] = await Promise.all([
        rows(users),
        rows(projects),
        db.select({ live: count(publications.url) }).from(publications),
        db.select({ status: runs.status, total: count() }).from(runs).where(gte(runs.createdAt, since)).groupBy(runs.status),
        db.select(spent()).from(events).where(usageSince(since)),
      ]);
      return {
        users: people,
        projects: built,
        publishedSites: sites?.live ?? 0,
        runs: Object.fromEntries(outcomes.map(({ status, total: runCount }) => [status, runCount])),
        ...usage!,
      };
    },

    async daily(days: number, now = new Date()): Promise<UsageDay[]> {
      const since = startOfWindow(days, now);
      const dayColumn = (column: typeof runs.createdAt | typeof events.createdAt) => sql<string>`to_char(${column} at time zone 'UTC', 'YYYY-MM-DD')`;
      const [runDay, eventDay] = [dayColumn(runs.createdAt), dayColumn(events.createdAt)];
      const [started, usage] = await Promise.all([
        db
          .select({ day: runDay, runs: count(), failed: sql<number>`count(*) filter (where ${runs.status} = 'FAILED')`.mapWith(Number) })
          .from(runs)
          .where(gte(runs.createdAt, since))
          .groupBy(sql`1`),
        db.select({ day: eventDay, ...spent() }).from(events).where(usageSince(since)).groupBy(sql`1`),
      ]);
      const byDay = new Map<string, UsageDay>();
      for (let index = 0; index < days; index += 1) {
        const day = dayOf(new Date(since.getTime() + index * DAY_MS));
        byDay.set(day, { day, runs: 0, failed: 0, tokens: 0, costUsd: 0 });
      }
      for (const row of [...started, ...usage]) {
        const current = byDay.get(row.day);
        if (current) byDay.set(row.day, { ...current, ...row });
      }
      return [...byDay.values()];
    },

    topUsers(since: Date, limit = 20): Promise<UserUsage[]> {
      const costs = db
        .select({ runId: events.runId, cost: sql<number>`sum(${amount("costUsd")})`.as("cost") })
        .from(events)
        .where(usageSince(since))
        .groupBy(events.runId)
        .as("costs");
      const costUsd = sql<number>`coalesce(sum(${costs.cost}), 0)::float8`.mapWith(Number);
      return db
        .select({ id: users.id, email: users.email, name: users.name, tier: accessGrants.tier, stepsUsed: sql<number>`coalesce(${accessGrants.stepsUsed}, 0)`.mapWith(Number), runs: count(runs.id), costUsd })
        .from(users)
        .innerJoin(projects, eq(projects.ownerId, users.id))
        .innerJoin(runs, and(eq(runs.projectId, projects.id), gte(runs.createdAt, since)))
        .leftJoin(costs, eq(costs.runId, runs.id))
        .leftJoin(accessGrants, eq(accessGrants.userId, users.id))
        .groupBy(users.id, accessGrants.userId)
        .orderBy(desc(costUsd), desc(count(runs.id)))
        .limit(limit);
    },
  };
}

export type UsageRepository = ReturnType<typeof createUsageRepository>;
