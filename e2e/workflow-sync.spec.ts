import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const accountId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";

async function chooseTool(page: Page, name: string) {
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name, exact: true }).click();
}

test("keeps local workflows available while explaining the Free-to-Pro boundary", async ({
  page,
}) => {
  await page.route("**/api/account/access", async (route) => {
    const now = Date.now();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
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

  await page.goto("/en/workflows");
  await expect(page.getByLabel("Workflow name")).toBeEnabled();
  await expect(page.getByText("No workflows saved yet.")).toBeVisible();
  await expect(
    page.getByText("Pro adds encrypted workflow sync"),
  ).toBeVisible();
  await expect(
    page
      .getByTestId("workflow-sync-panel")
      .getByRole("link", { name: "Learn about Pro" }),
  ).toHaveAttribute("href", "/en/pro");
  const accessibility = await new AxeBuilder({ page })
    .include('[data-testid="workflow-sync-panel"]')
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
});

test("enables encrypted workflow sync only after recovery confirmation", async ({
  page,
}) => {
  const uploadedBodies: string[] = [];
  let marker: Record<string, unknown> | null = null;
  let revision = 0;
  await page.route("**/api/account/access", async (route) => {
    const now = Date.now();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        authenticated: true,
        deploymentRegion: "global",
        methods: { emailMagicLink: true, github: true },
        billing: { checkout: true, portal: true },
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
            workflowSyncBytes: 2_097_152,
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
  await page.route("**/api/sync/workflows**", async (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      const cursor = new URL(request.url()).searchParams.get("cursor");
      const records =
        marker && !cursor
          ? [{ schemaVersion: 1, etag: '"revision:1"', item: marker }]
          : [];
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          schemaVersion: 1,
          records,
          cursor: (records.length ? "B" : "C").repeat(32),
          serverTime: Date.now(),
        }),
      });
      return;
    }
    const body = request.postData() ?? "";
    uploadedBodies.push(body);
    const value = JSON.parse(body) as Record<string, unknown>;
    if (!marker) marker = value;
    revision += 1;
    await route.fulfill({
      status: 201,
      headers: { ETag: `"revision:${revision}"` },
      body: "",
    });
  });

  await page.goto("/en/workflows");
  await page.getByLabel("Workflow name").fill("Private JSON path");
  await chooseTool(page, "JSON Formatter");
  await chooseTool(page, "YAML Formatter");
  await page.getByRole("button", { name: "Save workflow" }).click();

  await page.getByRole("button", { name: "Enable encrypted sync" }).click();
  const code = await page
    .getByTestId("workflow-sync-recovery-code")
    .textContent();
  expect(code).toBeTruthy();
  expect(uploadedBodies).toHaveLength(0);

  await page.getByRole("button", { name: "Confirm and enable" }).click();
  await expect(page.getByText(/The recovery code is incorrect/)).toBeVisible();
  expect(uploadedBodies).toHaveLength(0);

  await page.getByLabel("Re-enter the full recovery code").fill(code!);
  await page.getByRole("button", { name: "Confirm and enable" }).click();
  await expect(page.getByText("This device is connected")).toBeVisible();
  await expect.poll(() => uploadedBodies.length).toBeGreaterThanOrEqual(2);

  const wireText = uploadedBodies.join("\n");
  expect(wireText).not.toContain(code!);
  expect(wireText).not.toContain("Private JSON path");
  expect(wireText).not.toContain("json-formatter");
  expect(wireText).not.toContain("IT Tools encrypted sync key check");
  expect(wireText).toContain('"ciphertext"');

  const keyProperties = await page.evaluate(async (id) => {
    const request = indexedDB.open("it-tools-workflow-sync", 1);
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = database.transaction("account-state", "readonly");
    const getRequest = transaction.objectStore("account-state").get(id);
    const state = await new Promise<{ key: CryptoKey }>((resolve, reject) => {
      getRequest.onsuccess = () => resolve(getRequest.result);
      getRequest.onerror = () => reject(getRequest.error);
    });
    database.close();
    return {
      extractable: state.key.extractable,
      algorithm: state.key.algorithm.name,
      usages: [...state.key.usages],
    };
  }, accountId);
  expect(keyProperties).toEqual({
    extractable: false,
    algorithm: "AES-GCM",
    usages: ["encrypt", "decrypt"],
  });
  const accessibility = await new AxeBuilder({ page })
    .include('[data-testid="workflow-sync-panel"]')
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(
    accessibility.violations.filter(
      ({ impact }) => impact === "serious" || impact === "critical",
    ),
  ).toEqual([]);
});
