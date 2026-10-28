import { expect, test } from "@playwright/test";
import { fakeBackend } from "./fake-backend";

test("signed out visitors are sent to sign in", async ({ page }) => {
  await fakeBackend(page, false);
  await page.goto("/projects");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fprojects/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("a prompt written before signing in comes back once", async ({ page }) => {
  await fakeBackend(page, false);
  await page.goto("/");
  await page.getByLabel("Prompt").fill("A reading list");
  await page.getByRole("button", { name: "Build app" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto("/");
  await expect(page.getByLabel("Prompt")).toHaveValue("A reading list");
  await page.reload();
  await expect(page.getByLabel("Prompt")).toHaveValue("");
});

test("a prompt becomes a project with a streamed build and preview", async ({ page }) => {
  const backend = await fakeBackend(page);
  await page.goto("/");
  await page.getByLabel("Prompt").fill("A counter app with a reset button");
  await page.getByRole("button", { name: "Build app" }).click();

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
  await page.getByRole("button", { name: "Build app" }).click();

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

test("a big prompt lets the user pick a design and watch the team", async ({ page }) => {
  const backend = await fakeBackend(page);
  backend.complex = true;
  await page.goto("/");
  await page.getByRole("button", { name: /Small CRM/ }).click();
  await page.getByRole("button", { name: "Use this template" }).click();
  await expect(page.getByLabel("Prompt")).toHaveValue(/small CRM/);
  await page.getByRole("button", { name: "Build app" }).click();

  const dialog = page.getByRole("dialog", { name: "Design mockups" });
  await expect(page.frameLocator('iframe[title="Mockup: Quiet ledger"]').getByRole("heading", { name: "Ledger CRM" })).toBeVisible();
  await dialog.getByRole("radio", { name: "Bright board" }).click();
  await expect(page.frameLocator('iframe[title="Mockup: Bright board"]').getByRole("heading", { name: "Board CRM" })).toBeVisible();
  await dialog.getByRole("button", { name: "Use this design" }).click();

  await expect(page.getByText('Use the design "Bright board"')).toBeVisible({ timeout: 20_000 });
  expect(backend.designId).toBe("d2");
  await expect(page.getByRole("tab", { name: "Plan" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("list", { name: "Build progress" })).toContainText("Build 2/4");
  await expect(page.getByRole("list", { name: "Agents at work" })).toContainText("Coder: Deal chart");
  await page.getByRole("button", { name: /Contact store/ }).click();
  const log = page.getByRole("complementary", { name: "Log of Contact store" });
  await expect(log.getByText("Contact store is ready.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(log).toBeHidden();
});
