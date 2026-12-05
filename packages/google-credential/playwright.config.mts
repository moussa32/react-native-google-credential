import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./browser-tests",
  testMatch: "*.spec.ts",
  use: { baseURL: "http://localhost:8081", trace: "retain-on-failure" },
  projects: [
    {
      name: "chrome",
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
    },
    {
      name: "brave",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          executablePath:
            "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
        },
      },
    },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: "vite browser-tests --host localhost --port 8081 --strictPort",
    url: "http://localhost:8081",
    reuseExistingServer: false,
  },
});
