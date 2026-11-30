import { defineConfig, devices } from "@playwright/test";

const local = !process.env.CI;
// Port surchargeable (machines partagées) : PW_PORT=5617 npx playwright test
const port = Number(process.env.PW_PORT ?? 4173);
const launchOptions = local ? { executablePath: "/opt/pw-browsers/chromium" } : {};

export default defineConfig({
  testDir: "e2e",
  timeout: 180_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { baseURL: `http://localhost:${port}`, trace: "off", launchOptions },
  webServer: { command: `npx vite preview --port ${port} --strictPort`, port, reuseExistingServer: false },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"], launchOptions } },
    // les cibles au doigt (doigt.spec.ts) ne concernent que les téléphones
    { name: "desktop", testIgnore: /doigt\.spec/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, launchOptions } },
  ],
});
