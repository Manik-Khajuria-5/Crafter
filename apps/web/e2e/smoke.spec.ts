import { expect, test } from "@playwright/test";
import { fakeBackend } from "./fake-backend";

test("signed out visitors are sent to sign in", async ({ page }) => {
  await fakeBackend(page, false);
  await page.goto("/projects");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fprojects/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("a prompt becomes a project with a streamed build and preview", async ({ page }) => {
  const backend = await fakeBackend(page);
  await page.goto("/");
  await page.getByLabel("Prompt").fill("A counter app with a reset button");
  await page.getByRole("button", { name: "Build it" }).click();

  await expect(page).toHaveURL(/\/projects\/p1$/);
  expect(backend.projects[0]?.name).toBe("A counter app with a reset");
  await expect(page.getByText("A counter app with a reset button")).toBeVisible();
  await expect(page.getByText("counter", { exact: true })).toBeVisible();
  await expect(page.getByText("Wrote src/App.tsx", { exact: true })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Your app is ready" })).toBeVisible();
  await expect(page.frameLocator('iframe[title="Preview"]').getByRole("heading", { name: "Counter: 0" })).toBeVisible();
});

test("the projects page lists what was built", async ({ page }) => {
  const backend = await fakeBackend(page);
  backend.projects.push({ id: "p9", name: "Habit tracker", description: "streaks", starred: true, previewUrl: null, sandboxId: null });
  await page.goto("/projects");
  await expect(page.getByRole("link", { name: "Habit tracker" })).toBeVisible();
  await page.getByRole("link", { name: "Habit tracker" }).click();
  await expect(page).toHaveURL(/\/projects\/p9$/);
});

test("a vague prompt asks questions before it builds", async ({ page }) => {
  const backend = await fakeBackend(page);
  backend.asks = true;
  await page.goto("/");
  await page.getByLabel("Prompt").fill("A planner");
  await page.getByRole("button", { name: "Build it" }).click();

  const dialog = page.getByRole("dialog", { name: "Clarifying questions" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Answer the questions to start the build.")).toBeVisible();
  await page.getByRole("button", { name: "Answer", exact: true }).click();
  await dialog.getByRole("button", { name: "Teams" }).click();
  await dialog.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Your app is ready" })).toBeVisible({ timeout: 20_000 });
  await expect(dialog).toBeHidden();
  expect(backend.answers).toEqual([{ questionId: "q1", answer: "Teams" }]);
});
