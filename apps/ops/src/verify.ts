import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import type { ObjectStore } from "@crafter/storage";
import { SQL } from "bun";
import { listBackups, manifestKey, type BackupManifest } from "./backup";
import { countTables, runPg, type TableCounts } from "./postgres";

const HOUR_MS = 60 * 60_000;

export type Restore = (dumpPath: string) => Promise<TableCounts>;

export function differences(expected: TableCounts, actual: TableCounts): string[] {
  const names = [...new Set([...Object.keys(expected), ...Object.keys(actual)])].sort();
  return names.filter((name) => expected[name] !== actual[name]).map((name) => `${name}: expected ${expected[name] ?? "no table"}, found ${actual[name] ?? "no table"}`);
}

export const restoreInto =
  (url: string): Restore =>
  async (dumpPath) => {
    await using sql = new SQL({ url, max: 1 });
    const existing = Object.keys(await countTables(sql));
    if (existing.length > 0) throw new Error("the scratch database is not empty, refusing to restore into it");
    await runPg(["pg_restore", "--no-owner", "--no-privileges", "--exit-on-error", `--dbname=${new URL(url).pathname.slice(1)}`, dumpPath], url);
    return await countTables(sql);
  };

export async function verifyNewest(objects: ObjectStore, restore: Restore, maxAgeHours: number, now = new Date()): Promise<{ key: string; rows: number }> {
  const [newest] = await listBackups(objects);
  if (!newest) throw new Error("there are no backups");
  const manifest = JSON.parse(new TextDecoder().decode(await objects.get(manifestKey(newest.key)))) as BackupManifest;
  const ageHours = (now.getTime() - Date.parse(manifest.takenAt)) / HOUR_MS;
  if (ageHours > maxAgeHours) throw new Error(`the newest backup is ${Math.round(ageHours)} hours old, the limit is ${maxAgeHours}`);

  const path = `${tmpdir()}/verify-${crypto.randomUUID()}.dump`;
  try {
    await objects.download(newest.key, path);
    const problems = differences(manifest.tables, await restore(path));
    if (problems.length > 0) throw new Error(`the restored data does not match ${newest.key}: ${problems.join("; ")}`);
  } finally {
    await rm(path, { force: true });
  }
  return { key: newest.key, rows: Object.values(manifest.tables).reduce((sum, count) => sum + count, 0) };
}

export async function waitForPostgres(url: string, timeoutMs = 60_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      await using sql = new SQL({ url, max: 1 });
      await sql`select 1`;
      return;
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await Bun.sleep(1_000);
    }
  }
}
