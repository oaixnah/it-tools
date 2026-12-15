import AxeBuilder from "@axe-core/playwright";
import { getFieldValue, expect, test } from "./fixtures";

const accountId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";

test("creates and explicitly redeems a regional one-time Team invite", async ({
  page,
}) => {
  let team: Record<string, unknown> | null = null;
  let invitationToken = "";
  let redeemRequests = 0;
  await page.addInitScript(() => {
    const writes: string[] = [];
    Object.defineProperty(window, "__teamStorageWrites", { value: writes });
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
          plan: "team",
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
            automationApiRunsPerHour: 600,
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
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      headers: { "Cache-Control": "private, no-store, max-age=0" },
      body: JSON.stringify({ ok: false, error: "UNAVAILABLE" }),
    });
  });
  await page.route("**/api/account/teams", async (route) => {
    if (route.request().method() === "POST") {
      const request = route.request().postDataJSON() as Record<string, string>;
      team = {
        id: request.teamId,
        name: request.name,
        role: "owner",
        access: "write",
        createdAt: Date.now(),
        members: [
          {
            accountId,
            role: "owner",
            joinedAt: Date.now(),
            current: true,
          },
        ],
        invites: [],
        audit: [],
      };
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        headers: { "Cache-Control": "private, no-store, max-age=0" },
        body: JSON.stringify({ ok: true, teamId: request.teamId }),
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
        canCreate: true,
        limits: {
          maximumOwnedSpaces: 3,
          maximumMembers: 25,
          maximumPendingInvites: 25,
        },
        teams: team ? [team] : [],
      }),
    });
  });
  await page.route("**/api/account/teams/*/invites", async (route) => {
    const request = route.request().postDataJSON() as Record<string, string>;
    invitationToken = `itv_v1_${request.inviteId}_${request.secret}`;
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      headers: { "Cache-Control": "private, no-store, max-age=0" },
      body: JSON.stringify({ ok: true, inviteId: request.inviteId }),
    });
  });
  await page.route("**/api/account/team-invites/redeem", async (route) => {
    redeemRequests += 1;
    await route.fulfill({
      status: 202,
      contentType: "application/json",
      headers: { "Cache-Control": "private, no-store, max-age=0" },
      body: JSON.stringify({ ok: true }),
    });
  });

  await page.goto("/en/account");
  await page.getByLabel("Team name").fill("Platform");
  await page.getByRole("button", { name: "Create space" }).click();
  await expect(page.getByText("Platform", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Create one-time invite" }).click();
  const link = await getFieldValue(page.getByLabel("Shown once on this page"));
  expect(link).toContain("#team-invite=itv_v1_");
  expect(decodeURIComponent(link)).toContain(invitationToken);
  const writes = await page.evaluate(
    () =>
      (window as unknown as { __teamStorageWrites: string[] })
        .__teamStorageWrites,
  );
  expect(JSON.stringify(writes)).not.toContain(invitationToken);

  await page.goto(link);
  await expect(page.getByLabel("One-time invite token")).toHaveFieldValue(
    invitationToken,
  );
  await expect(page).not.toHaveURL(/team-invite/u);
  expect(redeemRequests).toBe(0);
  await page.getByRole("button", { name: "Join team" }).click();
  await expect(page.getByText("Team space updated.")).toBeVisible();
  expect(redeemRequests).toBe(1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});
