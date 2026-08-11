import { expect, test } from "bun:test";
import { MemoryRunControl } from "./run-control";

test("MemoryRunControl notifies live watchers and late watchers of a stop", async () => {
  const control = new MemoryRunControl();
  const seen: string[] = [];
  const unwatch = await control.onStop("r1", () => seen.push("live"));
  await control.requestStop("r1");
  await unwatch();
  await control.onStop("r1", () => seen.push("late"));
  await control.onStop("r2", () => seen.push("other"));
  expect(seen).toEqual(["live", "late"]);
});
