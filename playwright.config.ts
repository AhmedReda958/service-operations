import { defineConfig, devices } from "@playwright/test"

const baseURL = "http://localhost:3100"

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: "chromium" },
    },
  ],
  webServer: {
    command: "npm run dev -- --port 3100",
    url: `${baseURL}/sign-in`,
    env: { BETTER_AUTH_URL: baseURL, RELAY_SIMULATOR: "off" },
    timeout: 120_000,
  },
})
