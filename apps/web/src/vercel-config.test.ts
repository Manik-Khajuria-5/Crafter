import { expect, test } from "bun:test";
import config from "../vercel.json";

const rewrite = new RegExp(`^${config.rewrites[0]!.source}$`);
const headers = Object.fromEntries(config.headers[1]!.headers.map(({ key, value }) => [key, value]));

test("app routes load the app, and missing files stay missing", () => {
  for (const path of ["/", "/projects/123", "/sign-in", "/docs"]) expect([path, rewrite.test(path)]).toEqual([path, true]);
  for (const path of ["/assets/index-abc.js", "/assets/gone", "/robots.txt", "/og.png"]) expect([path, rewrite.test(path)]).toEqual([path, false]);
});

test("only previews can be framed and nobody can frame the app", () => {
  const policy = headers["Content-Security-Policy"]!;
  expect(policy).toContain("frame-src 'self' https://*.e2b.app;");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).not.toMatch(/script-src[^;]*'unsafe-(inline|eval)'/);
});
