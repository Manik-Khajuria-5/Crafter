import { expect, test } from "bun:test";
import { formatEvent } from "./format";

test("formatEvent renders tool activity and hides noise", () => {
  expect(formatEvent({ type: "tool_call", callId: "1", name: "write_file", input: { path: "src/A.tsx" } })).toBe("  > write_file src/A.tsx\n");
  expect(formatEvent({ type: "tool_result", callId: "1", name: "x", ok: true, output: "" })).toBeUndefined();
  expect(formatEvent({ type: "run_failed", error: "boom" })).toBe("\nfailed: boom\n");
});
