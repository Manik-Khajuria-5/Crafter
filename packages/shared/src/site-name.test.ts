import { expect, test } from "bun:test";
import { SITE_NAME_MAX, siteNameProblem, suggestSiteName } from "./site-name";

test("accepts subdomain labels and explains what is wrong with others", () => {
  expect(siteNameProblem("habit-tracker-2")).toBeUndefined();
  expect(siteNameProblem("ab")).toBe("too_short");
  expect(siteNameProblem("a".repeat(SITE_NAME_MAX + 1))).toBe("too_long");
  for (const bad of ["Habit", "-habit", "habit-", "ha--bit", "ha.bit", "ha_bit"]) expect(siteNameProblem(bad)).toBe("invalid");
  expect(siteNameProblem("admin")).toBe("reserved");
});

test("always suggests a valid name", () => {
  expect(suggestSiteName("Café Menu & Orders!")).toBe("cafe-menu-orders");
  expect(suggestSiteName("Café Menu", "x7k2")).toBe("cafe-menu-x7k2");
  expect(suggestSiteName("admin")).toBe("site-admin");
  for (const name of ["日本語", "", "a", "x".repeat(200), `${"word ".repeat(30)}`]) {
    expect(siteNameProblem(suggestSiteName(name, "x7k2"))).toBeUndefined();
  }
});
