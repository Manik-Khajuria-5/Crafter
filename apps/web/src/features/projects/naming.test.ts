import { expect, test } from "bun:test";
import { projectDescriptionFrom, projectNameFrom } from "./naming";

test("names a project from the first words of the prompt", () => {
  expect(projectNameFrom("  build a   todo app with dark mode and tags please")).toBe("Build a todo app with dark");
  expect(projectNameFrom("landing page!")).toBe("Landing page");
  expect(projectNameFrom("   ")).toBe("Untitled project");
  expect(projectNameFrom("a".repeat(80)).length).toBe(60);
});

test("clips long descriptions", () => {
  expect(projectDescriptionFrom("x".repeat(3_000))).toHaveLength(2_000);
});
