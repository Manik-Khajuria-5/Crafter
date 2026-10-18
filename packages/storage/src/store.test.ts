import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { bundleKey } from "./keys";
import { S3ObjectStore } from "./s3";
import { MemoryObjectStore, ObjectMissingError, type ObjectStore } from "./store";

const objects = new Map<string, Uint8Array>();
const authorizations: (string | null)[] = [];
let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      authorizations.push(request.headers.get("authorization"));
      if (request.method === "PUT") {
        objects.set(pathname, await request.bytes());
        return new Response(null, { headers: { etag: '"1"' } });
      }
      if (request.method === "DELETE") {
        objects.delete(pathname);
        return new Response(null, { status: 204 });
      }
      const found = objects.get(pathname);
      if (found) return new Response(new Blob([new Uint8Array(found)]));
      const body = "<Error><Code>NoSuchKey</Code><Message>missing</Message></Error>";
      return new Response(request.method === "HEAD" ? null : body, { status: 404, headers: { "content-type": "application/xml" } });
    },
  });
});

afterAll(() => server.stop(true));

const s3 = () =>
  new S3ObjectStore({ endpoint: `http://localhost:${server.port}`, region: "auto", bucket: "snaps", accessKeyId: "id", secretAccessKey: "secret" });

const stores: [string, () => ObjectStore][] = [
  ["memory", () => new MemoryObjectStore()],
  ["s3", s3],
];

describe.each(stores)("%s object store", (_name, create) => {
  test("stores, reads and removes binary objects", async () => {
    const store = create();
    const key = bundleKey("p1", "abc");
    const bytes = new Uint8Array([0, 255, 10, 13, 128]);
    await store.put(key, bytes);
    expect(await store.exists(key)).toBe(true);
    expect([...(await store.get(key))]).toEqual([...bytes]);
    await store.remove(key);
    expect(await store.exists(key)).toBe(false);
    await expect(store.get(key)).rejects.toBeInstanceOf(ObjectMissingError);
  });
});

test("memory store lists by prefix and moves files", async () => {
  const store = new MemoryObjectStore();
  await store.put("b/2", new Uint8Array(3));
  await store.put("b/1", new Uint8Array(1));
  await store.put("c/1", new Uint8Array(1));
  expect((await store.list("b/")).map(({ key, size }) => [key, size])).toEqual([["b/1", 1], ["b/2", 3]]);
  const path = `${tmpdir()}/store-${crypto.randomUUID()}`;
  await store.download("b/2", path);
  await store.upload("d", path);
  expect((await store.get("d")).length).toBe(3);
  await rm(path);
});

test("s3 requests are signed and addressed by bucket path", async () => {
  await s3().put("projects/p1/a.bundle", new Uint8Array([1]));
  expect([...objects.keys()]).toContain("/snaps/projects/p1/a.bundle");
  expect(authorizations.at(-1)).toContain("AWS4-HMAC-SHA256");
});
