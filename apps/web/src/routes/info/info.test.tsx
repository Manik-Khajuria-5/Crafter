import { afterEach, expect, test } from "bun:test";
import { cleanup, render, screen } from "@testing-library/react";
import { contactLine } from "./contact";
import { DocsPage } from "./docs";
import { PrivacyPage } from "./privacy";
import { TermsPage } from "./terms";

afterEach(cleanup);

test.each([["Docs", DocsPage], ["Privacy", PrivacyPage], ["Terms", TermsPage]] as const)("%s renders its sections", (title, Page) => {
  render(<Page />);
  expect(screen.getByRole("heading", { level: 1, name: title })).toBeTruthy();
  expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThan(4);
});

test("links to the contact address when there is one", () => {
  expect(contactLine("help@example.com")).toContain("mailto:help@example.com");
  expect(contactLine("")).not.toContain("mailto");
});
