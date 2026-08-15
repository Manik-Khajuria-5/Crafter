import { expect, test } from "bun:test";
import { timeAgo } from "./time";

const now = Date.parse("2026-08-15T12:00:00Z");

test("formats recent and older timestamps", () => {
  expect(timeAgo("2026-08-15T11:59:30Z", now)).toBe("just now");
  expect(timeAgo("2026-08-15T11:55:00Z", now)).toBe("5 minutes ago");
  expect(timeAgo("2026-08-14T12:00:00Z", now)).toBe("yesterday");
  expect(timeAgo("2026-07-01T12:00:00Z", now)).toBe("last month");
});
