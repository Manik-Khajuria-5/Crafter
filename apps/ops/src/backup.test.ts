import { expect, test } from "bun:test";
import { MemoryObjectStore } from "@crafter/storage";
import { dumpKeyAt, listBackups, manifestKey, pruneBackups } from "./backup";
import { pgEnv } from "./postgres";

const day = (value: number) => new Date(Date.UTC(2026, 9, value, 2));

async function stored(days: number[]): Promise<MemoryObjectStore> {
  const objects = new MemoryObjectStore();
  for (const value of days) {
    for (const key of [dumpKeyAt(day(value)), manifestKey(dumpKeyAt(day(value)))]) {
      await objects.put(key, new Uint8Array(1));
      objects.times.set(key, day(value));
    }
  }
  return objects;
}

test("lists finished backups, newest first", async () => {
  const objects = await stored([1, 3, 2]);
  await objects.put(dumpKeyAt(day(4)), new Uint8Array(1));
  expect((await listBackups(objects)).map(({ key }) => key)).toEqual([3, 2, 1].map((value) => dumpKeyAt(day(value))));
});

test("removes old backups but always keeps the newest", async () => {
  const objects = await stored([1, 2, 20]);
  expect(await pruneBackups(objects, 7, day(21))).toEqual([dumpKeyAt(day(2)), dumpKeyAt(day(1))]);
  expect(objects.objects.size).toBe(2);
  expect(await pruneBackups(objects, 7, day(31))).toEqual([]);
});

test("passes the connection to postgres tools without putting it on the command line", () => {
  expect(pgEnv("postgres://ada:p%40ss@db.example:6543/app?sslmode=require")).toEqual({
    PGHOST: "db.example",
    PGPORT: "6543",
    PGUSER: "ada",
    PGPASSWORD: "p@ss",
    PGDATABASE: "app",
    PGSSLMODE: "require",
  });
});
