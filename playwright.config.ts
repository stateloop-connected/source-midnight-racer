import { defineConfig, devices } from "@playwright/test";

const chromium = process.env.MR_CHROMIUM_PATH;
const project = process.env.MR_BROWSER ?? "chromium";
const profiles = {
  chromium: {
    ...devices["Desktop Chrome"],
    launchOptions: chromium ? { executablePath: chromium } : {},
  },
  mobile: {
    ...devices["Pixel 7"],
    launchOptions: chromium ? { executablePath: chromium } : {},
  },
  firefox: devices["Desktop Firefox"],
  webkit: devices["Desktop Safari"],
};

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: `test-results/${project}`,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4173/midnight-racer/",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: project,
      use: profiles[project as keyof typeof profiles] ?? profiles.chromium,
    },
  ],
  webServer: {
    command: "node scripts/serve-build.mjs",
    url: "http://127.0.0.1:4173/midnight-racer/",
    reuseExistingServer: !process.env.CI,
  },
});
