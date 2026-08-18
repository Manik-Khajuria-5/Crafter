import { expect, test } from "bun:test";
import { displayHost, normalizePath, previewSrc } from "./preview-url";

const base = "https://5173-abc.e2b.app";

test("normalizes paths typed in the url bar", () => {
  expect(normalizePath("")).toBe("/");
  expect(normalizePath("  about ")).toBe("/about");
  expect(normalizePath("/todos?done=1")).toBe("/todos?done=1");
});

test("keeps the preview on the sandbox origin", () => {
  expect(previewSrc(base, "/about")).toBe("https://5173-abc.e2b.app/about");
  expect(previewSrc(base, "//evil.example/x")).toBe("https://5173-abc.e2b.app/");
});

test("shows the host of the preview", () => {
  expect(displayHost(base)).toBe("5173-abc.e2b.app");
  expect(displayHost("not a url")).toBe("not a url");
});
