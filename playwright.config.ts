import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests", fullyParallel: true, workers: 3, retries: 0, timeout: 30_000, reporter: [["list"]],
  use: { baseURL: "http://localhost:3100", locale: "it-IT", launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } },
  projects: [
    { name: "telefono 390x844", testIgnore: /api\.spec/, use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: "desktop 1440x900", testIgnore: /api\.spec/, use: { viewport: { width: 1440, height: 900 } } },
    { name: "server", testMatch: /api\.spec/ },
  ],
  webServer: [
    { command: "npx tsx tests/stripe-mock.ts", url: "http://localhost:4010/health", reuseExistingServer: false },
    { command: "node --env-file=.env.test node_modules/next/dist/bin/next start -p 3100", url: "http://localhost:3100/robots.txt", reuseExistingServer: false },
  ],
});
