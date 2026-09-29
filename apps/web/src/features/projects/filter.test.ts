import { expect, test } from "bun:test";
import type { Project } from "@/lib/api/types";
import { filterProjects } from "./filter";

const project = (name: string, updatedAt: string, extra: Partial<Project> = {}): Project => ({
  id: name,
  ownerId: "u1",
  name,
  description: null,
  sandboxId: null,
  previewUrl: null,
  starred: false,
  createdAt: updatedAt,
  updatedAt,
  ...extra,
});

const projects = [
  project("Habit tracker", "2026-09-01"),
  project("Shop", "2026-09-03", { description: "Books and habits" }),
  project("CRM", "2026-09-02", { starred: true }),
];
const names = (query: string, starredOnly = false) => filterProjects(projects, { query, starredOnly }).map(({ name }) => name);

test("starred projects come first, then the newest", () => {
  expect(names("")).toEqual(["CRM", "Shop", "Habit tracker"]);
  expect(names("", true)).toEqual(["CRM"]);
});

test("every word has to match the name or the description", () => {
  expect(names("  HABIT ")).toEqual(["Shop", "Habit tracker"]);
  expect(names("habit books")).toEqual(["Shop"]);
  expect(names("habit", true)).toEqual([]);
});
