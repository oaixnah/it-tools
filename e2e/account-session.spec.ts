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
        billing: { checkout: false, portal: false },
        accountLifecycle: {
          resetSyncKey: false,
          deleteAccount: false,
          syncKeyVersion: null,
        },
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
  for (const path of [
    "/api/account/sync-key",
    "/api/account/delete",
    "/api/account/api-keys",
    "/api/account/teams",
    "/api/account/team-invites/redeem",
    "/api/internal/account-deletions/run",
    "/api/billing/checkout",
    "/api/billing/portal",
    "/api/billing/webhook",
    "/api/v1/tools/json-formatter",
  ]) {
    const response = await request.post(path, {
      headers: {
        Origin: "http://127.0.0.1:3000",
        "Content-Type": "application/json",
      },
      data: {},
    });
    expect(response.status()).toBe(503);
    expect(response.headers()["cache-control"]).toContain("no-store");
  }
});

test("shows the gated Pro offer without exposing provider identifiers", async ({
  page,
}) => {
  const accountId = "00000000-0000-4000-8000-000000000001";
  const sessionId = "00000000-0000-4000-8000-000000000002";
  await page.route("**/api/account/access", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Cache-Control": "private, no-store, max-age=0" },
      body: JSON.stringify({
        ok: true,
        authenticated: true,
        deploymentRegion: "global",
        methods: { emailMagicLink: true, github: true },
        billing: { checkout: true, portal: true },
        accountLifecycle: {
          resetSyncKey: false,
          deleteAccount: false,
          syncKeyVersion: null,
        },
        session: {
          schemaVersion: 1,
          sessionId,
          accountId,
          authenticationMethod: "email-magic-link",
          createdAt: Date.now() - 1_000,
          lastVerifiedAt: Date.now() - 1_000,
          expiresAt: Date.now() + 60_000,
        },
        entitlement: {
          schemaVersion: 3,
          accountId,
          plan: "free",
          billingState: "none",
          features: [],
          access: {
            workflowSync: "none",
            workflowSyncEndsAt: null,
            automationApi: "none",
          },
          limits: {
            workflowSyncRecords: 0,
            workflowSyncBytes: 0,
            workflowSyncWritesPerHour: 0,
            automationApiKeys: 0,
            automationApiRunsPerHour: 0,
          },
          revision: 1,
          issuedAt: Date.now(),
          expiresAt: Date.now() + 60_000,
        },
        workflowSync: { read: false, write: false },
      }),
    });
  });
  await page.route("**/api/account/sessions", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, sessions: [] }),
    });
  });
  await page.route("**/api/account/api-keys", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Cache-Control": "private, no-store, max-age=0" },
      body: JSON.stringify({
        schemaVersion: 1,
        ok: true,
        access: "none",
        limits: { maximumKeys: 0, runsPerHour: 0 },
        keys: [],
      }),
    });
  });
  await page.goto("/en/account");
  await expect(
    page.getByRole("button", { name: "USD 5 monthly" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "USD 48 yearly" }),
  ).toBeVisible();
  await expect(page.getByText(/14-day trial without a card/i)).toBeVisible();
  await expect(
    page
      .getByTestId("automation-api-keys")
      .getByRole("link", { name: "Learn about Pro" }),
  ).toHaveAttribute("href", "/en/pro");
  expect(await page.locator("body").innerText()).not.toMatch(
    /cus_|sub_|evt_|stripe_customer/iu,
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("requires explicit confirmation and signs every device out after sync-key reset", async ({
  page,
}) => {
  const accountId = "00000000-0000-4000-8000-000000000001";
  const sessionId = "00000000-0000-4000-8000-000000000002";
  const reference = "00000000-0000-4000-8000-000000000003";
  let lifecycleRequest: Record<string, unknown> | null = null;
  await page.route("**/api/account/access", async (route) => {
    const now = Date.now();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Cache-Control": "private, no-store, max-age=0" },
      body: JSON.stringify({
        ok: true,
        authenticated: true,
        deploymentRegion: "global",
        methods: { emailMagicLink: true, github: true },
        billing: { checkout: false, portal: false },
        accountLifecycle: {
          resetSyncKey: true,
          deleteAccount: true,
          syncKeyVersion: 1,
        },
        session: {
          schemaVersion: 1,
          sessionId,
          accountId,
          authenticationMethod: "email-magic-link",
          createdAt: now - 1_000,
          lastVerifiedAt: now - 1_000,
          expiresAt: now + 60_000,
        },
        entitlement: {
          schemaVersion: 3,
          accountId,
          plan: "free",
          billingState: "none",
          features: [],
          access: {
            workflowSync: "none",
            workflowSyncEndsAt: null,
            automationApi: "none",
          },
          limits: {
            workflowSyncRecords: 0,
            workflowSyncBytes: 0,
            workflowSyncWritesPerHour: 0,
            automationApiKeys: 0,
            automationApiRunsPerHour: 0,
          },
          revision: 1,
          issuedAt: now,
          expiresAt: now + 60_000,
        },
        workflowSync: { read: false, write: false },
      }),
    });
  });
  await page.route("**/api/account/sessions", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, sessions: [] }),
    });
  });
  await page.route("**/api/account/sync-key", async (route) => {
    lifecycleRequest = route.request().postDataJSON() as Record<
      string,
      unknown
    >;
    await route.fulfill({
      status: 202,
      contentType: "application/json",
      headers: { "Cache-Control": "private, no-store, max-age=0" },
      body: JSON.stringify({
        schemaVersion: 1,
        ok: true,
        operation: "reset-sync-key",
        reference,
        replayed: false,
      }),
    });
  });

  await page.goto("/en/account");
  const reset = page.getByRole("button", {
    name: "Permanently reset sync",
  });
  await expect(reset).toBeDisabled();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations).toEqual([]);
  await page
    .getByLabel("Type exactly: RESET ENCRYPTED SYNC")
    .fill("RESET ENCRYPTED SYNC");
  await expect(reset).toBeEnabled();
  await reset.click();

  await expect(
    page.getByText(/Cloud sync data.*every session were deleted/u),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Sign in or create an account" }),
  ).toBeVisible();
  expect(lifecycleRequest).toEqual({
    schemaVersion: 1,
    requestId: expect.any(String),
    confirmation: "RESET ENCRYPTED SYNC",
  });
  expect(JSON.stringify(lifecycleRequest)).not.toContain(accountId);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
});
