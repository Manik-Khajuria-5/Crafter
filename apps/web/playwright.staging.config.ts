import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.STAGING_URL;
if (!baseURL) throw new Error("set STAGING_URL to the address of the web app");

export default defineConfig({
  testDir: "./e2e-staging",
  workers: 1,
  retries: 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL, trace: "off", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
