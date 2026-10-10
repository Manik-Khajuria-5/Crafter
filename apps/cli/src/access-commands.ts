import { parseArgs } from "node:util";
import { createAdmins, pruneExpired, type AccessService, type GuestLinks } from "@crafter/access";
import type { Database } from "@crafter/db";
import { z } from "zod";
import { UsageError } from "./args";

export const ACCESS_USAGE = [
  "usage: bun run access <command>",
  "  invite <email> [--steps n] [--days n]",
  "  uninvite <email>",
  "  invites",
  "  guest-link <label> [--steps n] [--hours n] [--uses n] [--days n]",
  "  guest-links",
  "  revoke-link <id>",
  "  make-admin <email>",
  "  remove-admin <email>",
  "  prune [--dry-run] [--days n]",
].join("\n");

export type AccessCommandDeps = { db: Database; access: AccessService; links: GuestLinks; webOrigin: string };

const DAY_MS = 24 * 60 * 60_000;
const count = { type: "string" } as const;

function parse(argv: string[]) {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: { steps: count, days: count, hours: count, uses: count, "dry-run": { type: "boolean", default: false } },
    });
    const number = (name: "steps" | "days" | "hours" | "uses"): number | undefined => {
      if (values[name] === undefined) return undefined;
      const parsed = z.coerce.number().int().positive().safeParse(values[name]);
      if (!parsed.success) throw new UsageError(`--${name} must be a positive whole number`);
      return parsed.data;
    };
    return { command: positionals[0], target: positionals.slice(1).join(" "), number, dryRun: values["dry-run"] };
  } catch (error) {
    throw error instanceof UsageError ? error : new UsageError(error instanceof Error ? error.message : String(error));
  }
}

const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
const day = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : "never");

function checked<T>(schema: z.ZodType<T>, value: string, message: string): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new UsageError(message);
  return parsed.data;
}

export async function runAccessCommand(argv: string[], { db, access, links, webOrigin }: AccessCommandDeps): Promise<string[]> {
  const { command, target, number, dryRun } = parse(argv);
  const email = () => checked(z.email(), target, "an email address is required");
  const days = number("days");
  switch (command) {
    case "invite": {
      const steps = number("steps");
      const invite = await access.invite(email(), { ...(steps ? { stepLimit: steps } : {}), accessUntil: days ? inDays(days) : null });
      return [`invited ${invite.email}: ${invite.stepLimit} steps, ends ${day(invite.accessUntil)}`];
    }
    case "uninvite":
      return [(await access.revoke(email())) ? `ended access for ${target}` : `${target} had no access`];
    case "invites":
      return (await access.list()).map((invite) => [invite.email, invite.tier, invite.stepLimit, day(invite.accessUntil)].join("\t"));
    case "guest-link": {
      if (!target) throw new UsageError("a label is required");
      const terms = { label: target, stepLimit: number("steps") ?? 150, accessHours: number("hours") ?? 72, maxUses: number("uses") ?? 1, expiresAt: inDays(days ?? 7) };
      const { link, token } = await links.create(terms);
      return [`${webOrigin}/join?token=${token}`, `id ${link.id}, works until ${day(link.expiresAt)}. The link is shown only once.`];
    }
    case "guest-links":
      return (await links.list()).map((link) => [link.id, link.label, `${link.uses}/${link.maxUses} used`, day(link.expiresAt)].join("\t"));
    case "revoke-link":
      return [(await links.revoke(checked(z.uuid(), target, "a guest link id is required"))) ? "revoked" : "no such link"];
    case "make-admin":
    case "remove-admin":
      return [(await createAdmins(db).set(email(), command === "make-admin")) ? "done" : `${target} has no account yet`];
    case "prune": {
      const report = await pruneExpired(db, { dryRun, ...(days ? { keepDays: days } : {}) });
      return Object.entries(report).map(([name, rows]) => `${dryRun ? "would remove" : "removed"} ${rows} ${name}`);
    }
    default:
      throw new UsageError(command ? `unknown command "${command}"` : "a command is required");
  }
}
