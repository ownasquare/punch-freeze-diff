import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4313";

export default defineConfig({
  testDir: "./playwright",
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  reporter: [["list"]],
  timeout: 30_000,
  expect: {
    timeout: 5_000,
  },
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop-light",
      use: {
        browserName: "chromium",
        viewport: { width: 1280, height: 900 },
        colorScheme: "light",
      },
    },
    {
      name: "desktop-dark",
      use: {
        browserName: "chromium",
        viewport: { width: 1280, height: 900 },
        colorScheme: "dark",
      },
    },
    {
      name: "tablet-light",
      use: {
        browserName: "chromium",
        viewport: { width: 820, height: 1180 },
        colorScheme: "light",
      },
    },
    {
      name: "tablet-dark",
      use: {
        browserName: "chromium",
        viewport: { width: 820, height: 1180 },
        colorScheme: "dark",
      },
    },
    {
      name: "phone-light",
      use: {
        browserName: "chromium",
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        colorScheme: "light",
      },
    },
    {
      name: "phone-dark",
      use: {
        browserName: "chromium",
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        colorScheme: "dark",
      },
    },
  ],
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4313",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
