import { expect, test } from "bun:test";
import { parseDiff } from "./parse";

const DIFF = [
  "diff --git a/src/App.tsx b/src/App.tsx",
  "index 1111111..2222222 100644",
  "--- a/src/App.tsx",
  "+++ b/src/App.tsx",
  "@@ -1,3 +1,3 @@",
  " import React from 'react';",
  "-const title = 'Hi';",
  "+const title = 'Hello';",
  "+const subtitle = 'there';",
  "diff --git a/src/new.ts b/src/new.ts",
  "new file mode 100644",
  "--- /dev/null",
  "+++ b/src/new.ts",
  "@@ -0,0 +1 @@",
  "+export const x = 1;",
  "\\ No newline at end of file",
  "diff --git a/old.css b/old.css",
  "deleted file mode 100644",
  "",
].join("\n");

test("splits a unified diff into files with counts", () => {
  const files = parseDiff(DIFF);
  expect(files.map(({ path, change, additions, deletions }) => ({ path, change, additions, deletions }))).toEqual([
    { path: "src/App.tsx", change: "modified", additions: 2, deletions: 1 },
    { path: "src/new.ts", change: "added", additions: 1, deletions: 0 },
    { path: "old.css", change: "deleted", additions: 0, deletions: 0 },
  ]);
  expect(files[0]!.lines.map((line) => line.kind)).toEqual(["hunk", "context", "remove", "add", "add"]);
  expect(files[1]!.lines.at(-1)).toEqual({ kind: "add", text: "export const x = 1;" });
});

test("returns nothing for an empty diff", () => {
  expect(parseDiff("")).toEqual([]);
});
