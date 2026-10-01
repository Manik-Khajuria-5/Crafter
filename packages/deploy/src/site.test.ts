import { describe, expect, test } from "bun:test";
import { FakeSandbox } from "@crafter/agents";
import { SITE_LIMITS, SiteBuildError, buildSite, collectDist, parseDistListing } from "./site";

const ok = (stdout = "") => ({ exitCode: 0, stdout, stderr: "" });

const built = (listing: string, files: Record<string, string>) => new FakeSandbox(files).onExec("npx vite build", ok("built")).onExec("find dist", ok(listing));

describe("buildSite", () => {
  test("builds for production and reads every file with its digest", async () => {
    const sandbox = built("5 index.html\n3 assets/my app.js\n", { "dist/index.html": "hello", "dist/assets/my app.js": "abc" });
    const files = await buildSite(sandbox);
    expect(sandbox.commands[0]?.options.env).toEqual({ NODE_ENV: "production" });
    expect(files.map(({ path, sha1 }) => [path, sha1])).toEqual([
      ["assets/my app.js", "a9993e364706816aba3e25717850c26c9cd0d89d"],
      ["index.html", "aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d"],
    ]);
  });

  test("keeps the end of the log when the build fails", async () => {
    const sandbox = new FakeSandbox().onExec("npx vite build", { exitCode: 1, stdout: "x".repeat(5_000), stderr: "Could not resolve ./Missing" });
    const error = await buildSite(sandbox).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(SiteBuildError);
    expect((error as SiteBuildError).log).toEndWith("Could not resolve ./Missing");
    expect((error as SiteBuildError).log).toHaveLength(2_000);
  });
});

describe("collectDist", () => {
  test("refuses output that is empty, too large or has too many files", async () => {
    await expect(collectDist(built("", {}))).rejects.toThrow("index.html");
    await expect(collectDist(built("60 index.html\n", {}), { ...SITE_LIMITS, maxBytes: 50 })).rejects.toThrow("60 bytes");
    await expect(collectDist(built("1 index.html\n1 a.js\n", {}), { ...SITE_LIMITS, maxFiles: 1 })).rejects.toThrow("2 files");
  });

  test("parses names that contain spaces", () => {
    expect(parseDistListing("12 a b.txt\n")).toEqual([{ size: 12, path: "a b.txt" }]);
  });
});
