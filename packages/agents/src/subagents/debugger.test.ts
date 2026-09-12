import { expect, test } from "bun:test";
import type { BuildError } from "../preview/build-errors";
import { debugDetail } from "./debugger";

const error = (index: number): BuildError => ({ source: "typescript", file: `src/${index}.ts`, message: `TS${index}` });
const base = { goal: "a todo app", attempt: 2, maxAttempts: 3 };

test("describes errors and review findings together", () => {
  const detail = debugDetail({ ...base, errors: [error(1)], issues: [{ file: "src/App.tsx", message: "dead button" }, { message: "data is lost" }] });
  expect(detail).toContain("attempt 2 of 3");
  expect(detail).toContain("- [typescript] src/1.ts: TS1");
  expect(detail).toContain("- src/App.tsx: dead button\n- data is lost");
});

test("leaves out empty sections and caps long error lists", () => {
  const detail = debugDetail({ ...base, errors: Array.from({ length: 23 }, (_, index) => error(index)), issues: [] });
  expect(detail).not.toContain("Problems found in review");
  expect(detail).toContain("and 3 more errors.");
  expect(detail).not.toContain("src/22.ts");
});
