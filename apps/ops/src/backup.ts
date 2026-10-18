import { rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import type { ObjectStore, StoredObject } from "@crafter/storage";
import { SQL } from "bun";
import { countTables, runPg, type TableCounts } from "./postgres";

export const BACKUP_PREFIX = "postgres/";
const DAY_MS = 24 * 60 * 60_000;
const DUMP = ".dump";

export type BackupManifest = { takenAt: string; bytes: number; tables: TableCounts };

export const manifestKey = (dumpKey: string) => dumpKey.replace(/\.dump$/, ".json");

export const dumpKeyAt = (date: Date) => `${BACKUP_PREFIX}${date.toISOString().replace(/[:.]/g, "-")}${DUMP}`;

async function dump(url: string, path: string): Promise<TableCounts> {
  await using sql = new SQL({ url, max: 1 });
  return await sql.begin("isolation level repeatable read, read only", async (tx) => {
    const [row] = await tx`select pg_export_snapshot() as id`;
    const tables = await countTables(tx);
    await runPg(["pg_dump", "--format=custom", "--no-owner", "--no-privileges", `--snapshot=${row.id}`, `--file=${path}`], url);
    return tables;
  });
}

export async function backUp(url: string, objects: ObjectStore, now = new Date()): Promise<{ key: string } & BackupManifest> {
  const path = `${tmpdir()}/crafter-${crypto.randomUUID()}${DUMP}`;
  try {
    const tables = await dump(url, path);
    const manifest: BackupManifest = { takenAt: now.toISOString(), bytes: (await stat(path)).size, tables };
    const key = dumpKeyAt(now);
    await objects.upload(key, path);
    await objects.put(manifestKey(key), new TextEncoder().encode(JSON.stringify(manifest)));
    return { key, ...manifest };
  } finally {
    await rm(path, { force: true });
  }
}

export async function listBackups(objects: ObjectStore): Promise<StoredObject[]> {
  const all = await objects.list(BACKUP_PREFIX);
  const complete = new Set(all.map(({ key }) => key));
  return all.filter(({ key }) => key.endsWith(DUMP) && complete.has(manifestKey(key))).sort((a, b) => (a.key < b.key ? 1 : -1));
}

export async function pruneBackups(objects: ObjectStore, keepDays: number, now = new Date()): Promise<string[]> {
  const oldest = now.getTime() - keepDays * DAY_MS;
  const [, ...older] = await listBackups(objects);
  const expired = older.filter(({ modifiedAt }) => modifiedAt.getTime() < oldest).map(({ key }) => key);
  for (const key of expired) {
    await objects.remove(key);
    await objects.remove(manifestKey(key));
  }
  return expired;
}
