import { describe, expect, test } from "bun:test";
import { DEFAULT_PREVIEW_MINUTES, UsageError, parseArgs, waitForStop } from "./args";

describe("parseArgs", () => {
  test("joins words into the prompt", () => {
    expect(parseArgs(["a", "todo", "app"])).toEqual({ prompt: "a todo app", preview: false, previewMinutes: DEFAULT_PREVIEW_MINUTES });
  });

  test("reads --preview with an optional minute count", () => {
    expect(parseArgs(["--preview", "a blog"])).toMatchObject({ preview: true, previewMinutes: DEFAULT_PREVIEW_MINUTES, prompt: "a blog" });
    expect(parseArgs(["a blog", "--preview", "10"])).toMatchObject({ preview: true, previewMinutes: 10 });
  });

  test("rejects bad input", () => {
    expect(() => parseArgs([])).toThrow(UsageError);
    expect(() => parseArgs(["x", "--fast"])).toThrow("unknown option --fast");
    expect(() => parseArgs(["x", "--preview", "90"])).toThrow("between 1 and 60");
  });
});

describe("waitForStop", () => {
  test("resolves on timeout", async () => {
    expect(await waitForStop(5)).toBe("timeout");
  });

  test("resolves on a signal and removes its listener", async () => {
    const before = process.listenerCount("SIGUSR2");
    const waiting = waitForStop(10_000, ["SIGUSR2"]);
    process.emit("SIGUSR2");
    expect(await waiting).toBe("signal");
    expect(process.listenerCount("SIGUSR2")).toBe(before);
  });
});
