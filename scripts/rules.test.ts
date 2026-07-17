import { describe, expect, test } from "bun:test";
import { countChangedLines, findCommentLines, parseNumstat, validateMessage } from "./rules";

describe("countChangedLines", () => {
  test("sums added and deleted lines and skips ignored paths", () => {
    const stats = parseNumstat("10\t5\tsrc/a.ts\n400\t0\tbun.lock\n-\t-\tlogo.png\n3\t0\tpackages/db/drizzle/0000.sql");
    expect(countChangedLines(stats)).toBe(15);
  });
});

describe("findCommentLines", () => {
  test("flags hash comments in yaml but not shebangs", () => {
    expect(findCommentLines("ci.yml", "a: 1\n# no\nb: 2")).toEqual([2]);
    expect(findCommentLines("run.sh", "#!/bin/sh\necho hi")).toEqual([]);
  });

  test("flags sql, css and html comments", () => {
    expect(findCommentLines("x.sql", "select 1;\n-- no")).toEqual([2]);
    expect(findCommentLines("x.css", "/* no */\na{}")).toEqual([1]);
    expect(findCommentLines("x.html", "<!-- no -->")).toEqual([1]);
  });

  test("ignores typescript, which eslint covers", () => {
    expect(findCommentLines("x.ts", "// handled by eslint")).toEqual([]);
  });
});

describe("validateMessage", () => {
  test("accepts one or two line conventional messages", () => {
    expect(validateMessage("feat(api): add health route\n")).toEqual([]);
    expect(validateMessage("fix: handle empty body\n\nretries once on 5xx\n")).toEqual([]);
  });

  test("rejects long, malformed or attributed messages", () => {
    expect(validateMessage("added stuff")).toContain("subject must be type(scope): subject");
    expect(validateMessage("feat: a\n\nb\n\nc")).toContain("message must be 1 or 2 lines");
    expect(validateMessage("feat: a\n\nCo-Authored-By: x <y>")).toContain("trailers are not allowed");
    expect(validateMessage(`feat: ${"x".repeat(80)}`)).toContain("subject must be at most 72 characters");
  });
});
