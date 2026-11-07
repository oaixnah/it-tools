import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const accountId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";

test("creates a regional API key once without persisting its secret", async ({
  page,
}) => {
  let createdKey:
    | {
        keyId: string;
        name: string;
        requestId: string;
        schemaVersion: number;
        secret: string;
      }
    | undefined;
  await page.addInitScript(() => {
    const writes: string[] = [];
    Object.defineProperty(window, "__automationStorageWrites", {
      value: writes,
    });
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      writes.push(`${key}:${value}`);
      return setItem.call(this, key, value);
    };
  });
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
        methods: { emailMagicLink: true, github: false },
        billing: { checkout: false, portal: true },
        accountLifecycle: {
          resetSyncKey: false,
          deleteAccount: false,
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
          plan: "pro",
          billingState: "active",
          features: ["encrypted-workflow-sync", "automation-api"],
          access: {
            workflowSync: "write",
            workflowSyncEndsAt: null,
            automationApi: "write",
          },
          limits: {
            workflowSyncRecords: 50,
            workflowSyncBytes: 2 * 1_024 * 1_024,
            workflowSyncWritesPerHour: 120,
            automationApiKeys: 10,
            automationApiRunsPerHour: 60,
          },
          revision: 1,
          issuedAt: now,
          expiresAt: now + 60_000,
        },
        workflowSync: { read: true, write: true },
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
    if (route.request().method() === "POST") {
      createdKey = route.request().postDataJSON() as typeof createdKey;
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        headers: { "Cache-Control": "private, no-store, max-age=0" },
        body: JSON.stringify({
          schemaVersion: 1,
          ok: true,
          reference: createdKey?.requestId,
          replayed: false,
          key: {
            id: createdKey?.keyId,
            name: createdKey?.name,
            displayPrefix: `itt_v1_${createdKey?.keyId.slice(0, 8)}…`,
          },
        }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Cache-Control": "private, no-store, max-age=0" },
      body: JSON.stringify({
        schemaVersion: 1,
        ok: true,
        access: "write",
        limits: { maximumKeys: 10, runsPerHour: 60 },
        keys: createdKey
          ? [
              {
                id: createdKey.keyId,
                name: createdKey.name,
                displayPrefix: `itt_v1_${createdKey.keyId.slice(0, 8)}…`,
                createdAt: Date.now(),
                expiresAt: Date.now() + 90 * 24 * 60 * 60 * 1_000,
                lastUsedAt: null,
              },
            ]
          : [],
      }),
    });
  });

  await page.goto("/en/account");
  await page.getByLabel("Key name").fill("CI formatter");
  await page.getByRole("button", { name: "Create API key" }).click();
  const token = (await page.getByLabel("New API key").textContent()) ?? "";
  expect(token).toMatch(/^itt_v1_[0-9a-f-]{36}_[A-Za-z0-9_-]{43}$/u);
  expect(createdKey).toMatchObject({
    schemaVersion: 1,
    name: "CI formatter",
  });
  expect(createdKey?.secret).toHaveLength(43);
  expect(createdKey?.requestId).toMatch(/^[0-9a-f-]{36}$/u);
  const storageWrites = await page.evaluate(
    () =>
      (window as unknown as { __automationStorageWrites: string[] })
        .__automationStorageWrites,
  );
  expect(JSON.stringify(storageWrites)).not.toContain(token);
  await expect(
    page.getByText(`itt_v1_${createdKey?.keyId.slice(0, 8)}…`),
  ).toBeVisible();
  await page.getByRole("button", { name: "I saved it" }).click();
  await expect(page.getByLabel("New API key")).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});
