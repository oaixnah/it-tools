import { defineConfig, devices } from "@playwright/test";

const productionServer = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./e2e",
  testIgnore: "pwa.spec.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  workers: process.env.CI ? "50%" : 2,
  use: {
    baseURL: "http://127.0.0.1:3000",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    {
      name: "firefox",
      grep: /@cross-browser/,
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit",
      grep: /@cross-browser/,
      use: { ...devices["Desktop Safari"] },
    },
  ],
  webServer: {
    command: productionServer ? "pnpm run start" : "pnpm run dev",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    timeout: productionServer ? 120_000 : 60_000,
    env: {
      ...process.env,
      IT_TOOLS_DEPLOYMENT_REGION: "global",
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
      TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
      TURNSTILE_ALLOWED_HOSTNAMES: "127.0.0.1,localhost",
      RESEND_API_KEY: "re_test_key",
      FEEDBACK_FROM_EMAIL: "feedback@example.com",
      FEEDBACK_TO_EMAIL: "maintainer@example.com",
      UPSTASH_REDIS_REST_URL: "https://upstash.invalid",
      UPSTASH_REDIS_REST_TOKEN: "test-token",
      FEEDBACK_RATE_LIMIT_SECRET: "test-rate-limit-secret",
      IT_TOOLS_CLIENT_IP_HEADER: "x-real-ip",
      IT_TOOLS_CLIENT_IP_HOPS: "1",
    },
  },
});
