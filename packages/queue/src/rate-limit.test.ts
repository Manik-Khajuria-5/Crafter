import { expect, test } from "bun:test";
import { MemoryRateLimiter } from "./rate-limit";

test("allows a burst, then refills at a steady rate per key", async () => {
  let now = 0;
  const limiter = new MemoryRateLimiter(() => now);
  const bucket = { capacity: 3, perMinute: 60 };
  const take = async (key = "a") => (await limiter.take(key, bucket)).allowed;
  expect([await take(), await take(), await take(), await take()]).toEqual([true, true, true, false]);
  expect(await take("b")).toBe(true);
  now += 400;
  expect(await limiter.take("a", bucket)).toEqual({ allowed: false, retryAfterMs: 600 });
  now += 600;
  expect([await take(), await take()]).toEqual([true, false]);
  now += 60 * 60_000;
  expect([await take(), await take(), await take(), await take()]).toEqual([true, true, true, false]);
});
