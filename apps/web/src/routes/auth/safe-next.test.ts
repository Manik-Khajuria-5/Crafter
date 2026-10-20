import { expect, test } from "bun:test";
import { safeNext } from "./safe-next";

test("returns to pages of this site only", () => {
  expect(safeNext("/projects/1?tab=code#top")).toBe("/projects/1?tab=code#top");
  for (const bad of [null, "", "projects", "https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil.test", "/.//evil.test", "javascript:alert(1)"]) {
    expect([bad, safeNext(bad)]).toEqual([bad, "/projects"]);
  }
});
