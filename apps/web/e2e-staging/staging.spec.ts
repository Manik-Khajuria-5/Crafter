import { expect, test, type Page } from "@playwright/test";

const env = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`set ${name}`);
  return value;
};

const api = () => env("STAGING_API_URL").replace(/\/$/, "");
const BUILD_MS = 12 * 60_000;

async function signIn(page: Page): Promise<void> {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(env("STAGING_EMAIL"));
  await page.getByLabel("Password").fill(env("STAGING_PASSWORD"));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/projects$/);
}

test("the public pages load", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Build anything with plain English." })).toBeVisible();
  await expect(page.getByRole("figure", { name: "Sample build" })).toBeVisible();
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toBeVisible();
});

test("the api is up and closed to strangers", async ({ request }) => {
  expect((await request.get(`${api()}/health`)).ok()).toBe(true);
  expect((await request.get(`${api()}/projects`)).status()).toBe(401);
});

test("a session survives a reload and ends on sign out", async ({ page }) => {
  await signIn(page);
  await page.reload();
  await expect(page).toHaveURL(/\/projects$/);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto("/projects");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("a prompt becomes a running app", async ({ page }) => {
  test.skip(process.env.STAGING_SKIP_BUILD === "true", "builds are turned off for this run");
  test.setTimeout(BUILD_MS + 60_000);
  await signIn(page);
  await page.goto("/");
  await page.getByLabel("Prompt").fill('Make a page with only the heading "Staging works" and a button that counts its clicks. Keep it to one file and ask no questions.');
  await page.getByRole("button", { name: "Build app" }).click();
  await page.waitForURL(/\/projects\/[0-9a-f-]{36}$/);
  const projectId = page.url().split("/").at(-1)!;
  try {
    await expect(page.getByRole("status").filter({ hasText: "Your app is ready" })).toBeVisible({ timeout: BUILD_MS });
    await expect(page.frameLocator('iframe[title="Preview"]').getByRole("heading", { name: "Staging works" })).toBeVisible({ timeout: 60_000 });
  } finally {
    await page.request.delete(`${api()}/projects/${projectId}`);
  }
});
