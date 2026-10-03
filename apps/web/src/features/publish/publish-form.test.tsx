import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "bun:test";
import type { Publication } from "@/lib/api/types";
import { PublishForm } from "./publish-form";

const live: Publication = { slug: "habits", action: "publish", status: "SUCCEEDED", error: null, url: "https://habits.test", publishedAt: null };

function show(publication: Publication | null, building = false) {
  const published: string[] = [];
  render(<PublishForm state={{ publication, suggestedSlug: "habits" }} building={building} sending={false} error={null} onPublish={(slug) => published.push(slug)} onUnpublish={() => published.push("offline")} />);
  return published;
}

const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;

test("publishes under a valid name only", () => {
  const published = show(null);
  fireEvent.change(screen.getByLabelText("Site name"), { target: { value: "no spaces" } });
  expect(button("Publish").disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Site name"), { target: { value: "My-Habits" } });
  fireEvent.click(button("Publish"));
  expect(published).toEqual(["my-habits"]);
});

test("a live site keeps its link when a later publish fails", () => {
  const published = show({ ...live, status: "FAILED", error: "the production build failed" });
  expect(screen.getByRole("link").getAttribute("href")).toBe("https://habits.test");
  expect(screen.getByRole("alert").textContent).toContain("the production build failed");
  fireEvent.click(button("Take offline"));
  expect(published).toEqual(["offline"]);
});

test("nothing can be sent while a build or an operation is running", () => {
  show({ ...live, status: "PENDING" });
  expect(button("Working…").disabled).toBe(true);
});
