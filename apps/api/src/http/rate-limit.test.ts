import { expect, test } from "bun:test";
import { MemoryRateLimiter } from "@crafter/queue";
import { createHarness } from "../testing/harness";
import { clientAddress } from "./rate-limit";

test("limits each address on its own and says when to come back", async () => {
  const harness = await createHarness({ limiter: new MemoryRateLimiter(() => 0), proxyHops: 1 });
  const redeem = (address: string) =>
    harness.app.handle(
      new Request("http://api.test/access/guest", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": address },
        body: JSON.stringify({ token: "x".repeat(32), email: "a@example.com" }),
      }),
    );
  for (let attempt = 0; attempt < 10; attempt += 1) expect((await redeem("1.1.1.1")).status).toBe(410);
  const refused = await redeem("spoofed, 1.1.1.1");
  expect(refused.status).toBe(429);
  expect(refused.headers.get("retry-after")).toBe("12");
  expect(await refused.json()).toMatchObject({ error: { code: "rate_limited" } });
  expect((await redeem("2.2.2.2")).status).toBe(410);
  await harness.close();
});

test("a broken limiter does not take the api down", async () => {
  const harness = await createHarness({ limiter: { take: () => Promise.reject(new Error("redis down")) } });
  expect((await harness.call("alice", "GET", "/projects")).status).toBe(200);
  await harness.close();
});

test("trusts only the proxies it was told about", () => {
  expect(clientAddress("9.9.9.9", "10.0.0.1")).toBe("10.0.0.1");
  expect(clientAddress("fake, 1.1.1.1, 35.0.0.1", "10.0.0.1", 2)).toBe("1.1.1.1");
  expect(clientAddress("1.1.1.1", "10.0.0.1", 2)).toBe("1.1.1.1");
  expect(clientAddress(null, undefined, 2)).toBe("unknown");
});
