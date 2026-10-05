import { expect, test } from "bun:test";
import { userKeys, users } from "@crafter/db";
import { createTestDb } from "@crafter/db/testing";
import { createKeyVault } from "./key-vault";
import { SecretBox } from "./secret-box";

const key = (byte: number) => Buffer.alloc(32, byte).toString("base64");

test("sealed secrets open only with the same key and owner", () => {
  const box = new SecretBox(key(1));
  const sealed = box.seal("sk-ant-secret", "u1");
  expect(sealed).not.toBe(box.seal("sk-ant-secret", "u1"));
  expect(box.open(sealed, "u1")).toBe("sk-ant-secret");
  expect(() => box.open(sealed, "u2")).toThrow("could not be opened");
  expect(() => new SecretBox(key(2)).open(sealed, "u1")).toThrow("could not be opened");
  const [version, nonce, body, tag] = sealed.split(".");
  expect(() => box.open([version, nonce, `A${body!.slice(1)}`, `${tag!.slice(0, 8)}`].join("."), "u1")).toThrow();
  expect(() => box.open("plain text", "u1")).toThrow("unknown format");
  expect(() => new SecretBox("c2hvcnQ=")).toThrow("32 bytes");
});

test("the vault stores only sealed keys", async () => {
  const handle = await createTestDb();
  await handle.db.insert(users).values({ id: "u1", email: "a@b.c", name: "A" });
  const vault = createKeyVault(handle.db, key(1));
  await vault.save("u1", "sk-ant-first-1111");
  await vault.save("u1", "sk-ant-second-2222");
  const [row] = await handle.db.select().from(userKeys);
  expect(JSON.stringify(row)).not.toContain("sk-ant");
  expect(await vault.info("u1")).toEqual({ hint: "2222", savedAt: expect.any(Date) });
  expect(await vault.reveal("u1")).toBe("sk-ant-second-2222");
  await vault.remove("u1");
  expect(await vault.reveal("u1")).toBeNull();
  await expect(createKeyVault(handle.db, undefined).save("u1", "x")).rejects.toThrow("no encryption key");
  await handle.close();
});
