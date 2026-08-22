import { expect, test } from "bun:test";
import { frameStyle, storedDevice } from "./devices";

test("sizes the frame for each device", () => {
  expect(frameStyle("desktop")).toEqual({ width: "100%", height: "100%" });
  expect(frameStyle("mobile")).toEqual({ width: "390px", height: "min(844px, 100%)" });
});

test("falls back to desktop for unknown stored values", () => {
  expect(storedDevice({ getItem: () => "tablet" })).toBe("tablet");
  expect(storedDevice({ getItem: () => "watch" })).toBe("desktop");
  expect(storedDevice({ getItem: () => null })).toBe("desktop");
});
