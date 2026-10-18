import { beforeEach, expect, test } from "bun:test";
import { MemoryObjectStore } from "@crafter/storage";
import { dumpKeyAt, manifestKey } from "./backup";
import { differences, verifyNewest } from "./verify";

const takenAt = new Date("2026-10-18T02:15:00Z");
const later = (hours: number) => new Date(takenAt.getTime() + hours * 60 * 60_000);
const tables = { "public.users": 3, "public.runs": 9 };

let objects: MemoryObjectStore;

beforeEach(async () => {
  objects = new MemoryObjectStore();
  const key = dumpKeyAt(takenAt);
  await objects.put(key, new TextEncoder().encode("dump"));
  await objects.put(manifestKey(key), new TextEncoder().encode(JSON.stringify({ takenAt, bytes: 4, tables })));
});

test("accepts a backup that restores to the same row counts", async () => {
  const restored: string[] = [];
  const restore = async (path: string) => {
    restored.push(await Bun.file(path).text());
    return tables;
  };
  expect(await verifyNewest(objects, restore, 30, later(4))).toEqual({ key: dumpKeyAt(takenAt), rows: 12 });
  expect(restored).toEqual(["dump"]);
});

test("fails when data is missing, the backup is old, or there is none", async () => {
  await expect(verifyNewest(objects, async () => ({ "public.users": 2 }), 30, later(4))).rejects.toThrow("public.users: expected 3, found 2");
  await expect(verifyNewest(objects, async () => tables, 30, later(50))).rejects.toThrow("50 hours old");
  await expect(verifyNewest(new MemoryObjectStore(), async () => tables, 30)).rejects.toThrow("there are no backups");
});

test("names missing and unexpected tables", () => {
  expect(differences({ a: 1, b: 2 }, { b: 2, c: 0 })).toEqual(["a: expected 1, found no table", "c: expected no table, found 0"]);
});
