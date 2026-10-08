import { expect, test } from "bun:test";
import { createHarness } from "../testing/harness";

test("answers with a request id and keeps a sane one from the proxy", async () => {
  const harness = await createHarness();
  const ask = async (id?: string) => {
    const response = await harness.app.handle(new Request("http://api.test/health", id ? { headers: { "x-request-id": id } } : {}));
    return response.headers.get("x-request-id");
  };
  expect(await ask("edge-12345678")).toBe("edge-12345678");
  expect(await ask("bad id\tvalue")).toMatch(/^[0-9a-f-]{36}$/);
  expect(await ask()).not.toBe(await ask());
  await harness.close();
});
