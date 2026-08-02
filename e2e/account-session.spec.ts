import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("discovers the account area and degrades safely without server configuration", async ({
  page,
}, testInfo) => {
  await page.goto("/en");
  if (testInfo.project.name === "mobile") {
    await page.getByRole("button", { name: "Open navigation" }).click();
  }
  await page.getByRole("link", { name: "Account & devices" }).click();
  await expect(page).toHaveURL(/\/en\/account$/u);
  await expect(
    page.getByRole("heading", { name: "Account & devices" }),
  ).toBeVisible();
  await expect(page.getByText("Account service unavailable")).toBeVisible();
  await expect(page.getByText(/local tools are unaffected/i)).toBeVisible();
});

test("shows configured same-origin login methods on desktop and Pixel 7", async ({
  page,
}) => {
  await page.route("**/api/account/access", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Cache-Control": "private, no-store, max-age=0" },
      body: JSON.stringify({
        ok: true,
        authenticated: false,
        deploymentRegion: "global",
        methods: { emailMagicLink: true, github: true },
        workflowSync: { read: false, write: false },
      }),
    });
  });
  await page.goto("/en/account");
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send Magic Link" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue with GitHub" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("never permits account or auth API responses to enter shared caches", async ({
  request,
}) => {
  for (const path of ["/api/account/access", "/api/auth/get-session"]) {
    const response = await request.get(path);
    expect(response.status()).toBe(503);
    expect(response.headers()["cache-control"]).toContain("no-store");
  }
});
