import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
  magicLink: vi.fn(),
  social: vi.fn(),
  signOut: vi.fn(),
  revokeSessions: vi.fn(),
}));
const billingMocks = vi.hoisted(() => ({ navigate: vi.fn() }));
const lifecycleMocks = vi.hoisted(() => ({ removeLocalState: vi.fn() }));

vi.mock("@/lib/auth/client", () => ({
  authClient: {
    signIn: { magicLink: authMocks.magicLink, social: authMocks.social },
    signOut: authMocks.signOut,
    revokeSessions: authMocks.revokeSessions,
  },
}));
vi.mock("@/lib/billing/client", () => ({
  navigateToBillingProvider: billingMocks.navigate,
}));
vi.mock("@/lib/workflow-sync/state-storage", () => ({
  removeLocalWorkflowSyncState: lifecycleMocks.removeLocalState,
}));

import { AccountWorkbench } from "./account-workbench";

const accountId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";

function lifecycleAccess() {
  const now = Date.now();
  return {
    ok: true,
    authenticated: true,
    deploymentRegion: "global",
    methods: { emailMagicLink: true, github: false },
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
  };
}

function noAutomationKeys() {
  return Response.json({
    schemaVersion: 1,
    ok: true,
    access: "none",
    limits: { maximumKeys: 0, runsPerHour: 0 },
    keys: [],
  });
}

function noTeamSpaces() {
  return Response.json({
    schemaVersion: 1,
    ok: true,
    canCreate: false,
    limits: {
      maximumOwnedSpaces: 3,
      maximumMembers: 25,
      maximumPendingInvites: 25,
    },
    teams: [],
  });
}

describe("AccountWorkbench", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    authMocks.magicLink.mockReset().mockResolvedValue({ error: null });
    authMocks.social.mockReset().mockResolvedValue({ error: null });
    authMocks.signOut.mockReset().mockResolvedValue({ error: null });
    authMocks.revokeSessions.mockReset().mockResolvedValue({ error: null });
    billingMocks.navigate.mockReset().mockReturnValue(true);
    lifecycleMocks.removeLocalState.mockReset().mockResolvedValue(true);
  });

  it("offers only configured login methods and keeps the email in page memory", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          ok: true,
          authenticated: false,
          deploymentRegion: "global",
          methods: { emailMagicLink: true, github: true },
          billing: { checkout: false, portal: false },
          workflowSync: { read: false, write: false },
        }),
      ),
    );
    const user = userEvent.setup();
    render(<AccountWorkbench locale="en" />);
    const email = await screen.findByLabelText("Email");
    await user.type(email, "person@example.com");
    await user.click(screen.getByRole("button", { name: "Send Magic Link" }));
    expect(authMocks.magicLink).toHaveBeenCalledWith({
      email: "person@example.com",
      callbackURL: "/en/account",
      errorCallbackURL: "/en/account",
    });
    expect(await screen.findByText(/sign-in link sent/i)).toBeVisible();
    expect(email).toHaveValue("person@example.com");
    expect(
      screen.getByRole("button", { name: "Continue with GitHub" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Compare Free, Pro, and Team" }),
    ).toHaveAttribute("href", "/en/pro");
  });

  it("shows sanitized account, entitlement, region, and device information", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          ok: true,
          authenticated: true,
          deploymentRegion: "global",
          methods: { emailMagicLink: true, github: true },
          billing: { checkout: false, portal: false },
          session: {
            schemaVersion: 1,
            sessionId,
            accountId,
            authenticationMethod: "email-magic-link",
            createdAt: 1_000,
            lastVerifiedAt: 1_000,
            expiresAt: Date.now() + 10_000,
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
      )
      .mockResolvedValueOnce(
        Response.json({
          ok: true,
          sessions: [
            {
              sessionId,
              authenticationMethod: "email-magic-link",
              current: true,
              createdAt: 1_000,
              expiresAt: Date.now() + 86_400_000,
              deviceLabel: "Chrome · macOS",
            },
          ],
        }),
      )
      .mockResolvedValueOnce(noAutomationKeys())
      .mockResolvedValueOnce(noTeamSpaces());
    vi.stubGlobal("fetch", fetcher);
    render(<AccountWorkbench locale="en" />);
    expect(await screen.findByText(accountId)).toBeVisible();
    expect(
      screen.getByText("Outside mainland China · Singapore"),
    ).toBeVisible();
    expect(screen.getByText("Chrome · macOS")).toBeVisible();
    expect(screen.getByText("Current device")).toBeVisible();
    expect(screen.getByText(/Pro sales are not open yet/i)).toBeVisible();
    expect(document.body.textContent).not.toMatch(
      /browser-secret|203\.0\.113|Mozilla\/5\.0/u,
    );
  });

  it("starts only a server-selected checkout operation and follows a verified provider URL", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          ok: true,
          authenticated: true,
          deploymentRegion: "global",
          methods: { emailMagicLink: true, github: false },
          billing: { checkout: true, portal: true },
          session: {
            schemaVersion: 1,
            sessionId,
            accountId,
            authenticationMethod: "email-magic-link",
            createdAt: 1_000,
            lastVerifiedAt: 1_000,
            expiresAt: Date.now() + 10_000,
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
      )
      .mockResolvedValueOnce(Response.json({ ok: true, sessions: [] }))
      .mockResolvedValueOnce(noAutomationKeys())
      .mockResolvedValueOnce(noTeamSpaces())
      .mockResolvedValueOnce(
        Response.json(
          {
            ok: true,
            url: "https://checkout.stripe.com/c/pay/test",
            trialIncluded: true,
          },
          { status: 201 },
        ),
      );
    vi.stubGlobal("fetch", fetcher);
    const user = userEvent.setup();
    render(<AccountWorkbench locale="en" />);
    await user.click(
      await screen.findByRole("button", { name: "USD 5 monthly" }),
    );
    const [path, init] = fetcher.mock.calls[4] as [string, RequestInit];
    expect(path).toBe("/api/billing/checkout");
    expect(JSON.parse(String(init.body))).toMatchObject({
      schemaVersion: 1,
      interval: "month",
      locale: "en",
    });
    expect(JSON.parse(String(init.body)).requestId).toMatch(/^[0-9a-f-]{36}$/u);
    expect(billingMocks.navigate).toHaveBeenCalledWith(
      "https://checkout.stripe.com/c/pay/test",
    );
  });

  it("opens the hosted portal for an existing Pro account", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          ok: true,
          authenticated: true,
          deploymentRegion: "global",
          methods: { emailMagicLink: true, github: false },
          billing: { checkout: false, portal: true },
          session: {
            schemaVersion: 1,
            sessionId,
            accountId,
            authenticationMethod: "email-magic-link",
            createdAt: 1_000,
            lastVerifiedAt: 1_000,
            expiresAt: Date.now() + 10_000,
          },
          entitlement: {
            schemaVersion: 3,
            accountId,
            plan: "pro",
            billingState: "past_due",
            features: ["encrypted-workflow-sync"],
            access: {
              workflowSync: "read",
              workflowSyncEndsAt: Date.now() + 60_000,
              automationApi: "none",
            },
            limits: {
              workflowSyncRecords: 50,
              workflowSyncBytes: 2 * 1_024 * 1_024,
              workflowSyncWritesPerHour: 0,
              automationApiKeys: 0,
              automationApiRunsPerHour: 0,
            },
            revision: 2,
            issuedAt: Date.now(),
            expiresAt: Date.now() + 60_000,
          },
          workflowSync: { read: true, write: false },
        }),
      )
      .mockResolvedValueOnce(Response.json({ ok: true, sessions: [] }))
      .mockResolvedValueOnce(noAutomationKeys())
      .mockResolvedValueOnce(noTeamSpaces())
      .mockResolvedValueOnce(
        Response.json(
          {
            ok: true,
            url: "https://billing.stripe.com/p/session/test",
          },
          { status: 201 },
        ),
      );
    vi.stubGlobal("fetch", fetcher);
    const user = userEvent.setup();
    render(<AccountWorkbench locale="en" />);
    expect(await screen.findByText("Past due · read only")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Manage billing" }));
    const [path, init] = fetcher.mock.calls[4] as [string, RequestInit];
    expect(path).toBe("/api/billing/portal");
    expect(JSON.parse(String(init.body))).toMatchObject({
      schemaVersion: 1,
      locale: "en",
    });
    expect(JSON.parse(String(init.body))).not.toHaveProperty("interval");
    expect(billingMocks.navigate).toHaveBeenCalledWith(
      "https://billing.stripe.com/p/session/test",
    );
  });

  it("keeps local tools usable when account services are unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ ok: false, code: "UNAVAILABLE" }, { status: 503 }),
      ),
    );
    render(<AccountWorkbench locale="en" />);
    expect(
      await screen.findByText("Account service unavailable"),
    ).toBeVisible();
    expect(screen.getByText(/local tools are unaffected/i)).toBeVisible();
    await waitFor(() => expect(screen.queryByLabelText("Email")).toBeNull());
  });

  it("requires an exact phrase and clears only local sync state after reset", async () => {
    const reference = "00000000-0000-4000-8000-000000000010";
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json(lifecycleAccess()))
      .mockResolvedValueOnce(Response.json({ ok: true, sessions: [] }))
      .mockResolvedValueOnce(noAutomationKeys())
      .mockResolvedValueOnce(noTeamSpaces())
      .mockResolvedValueOnce(
        Response.json(
          {
            schemaVersion: 1,
            ok: true,
            operation: "reset-sync-key",
            reference,
            replayed: false,
          },
          { status: 202 },
        ),
      );
    vi.stubGlobal("fetch", fetcher);
    const user = userEvent.setup();
    render(<AccountWorkbench locale="en" />);
    const reset = await screen.findByRole("button", {
      name: "Permanently reset sync",
    });
    expect(reset).toBeDisabled();
    await user.type(
      screen.getByLabelText(/Type exactly: RESET ENCRYPTED SYNC/),
      "RESET ENCRYPTED SYNC",
    );
    expect(reset).toBeEnabled();
    await user.click(reset);
    expect(
      await screen.findByText(/Cloud sync data.*were deleted/),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Sign in or create an account" }),
    ).toBeVisible();
    expect(lifecycleMocks.removeLocalState).toHaveBeenCalledWith(accountId);
    const [path, init] = fetcher.mock.calls[4] as [string, RequestInit];
    expect(path).toBe("/api/account/sync-key");
    const body = String(init.body);
    expect(body).toContain("RESET ENCRYPTED SYNC");
    expect(body).not.toContain(accountId);
  });

  it("returns to signed-out state after account deletion and retains local tools", async () => {
    const reference = "00000000-0000-4000-8000-000000000011";
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json(lifecycleAccess()))
      .mockResolvedValueOnce(Response.json({ ok: true, sessions: [] }))
      .mockResolvedValueOnce(noAutomationKeys())
      .mockResolvedValueOnce(noTeamSpaces())
      .mockResolvedValueOnce(
        Response.json(
          {
            schemaVersion: 1,
            ok: true,
            operation: "delete-account",
            reference,
            replayed: false,
          },
          { status: 202 },
        ),
      );
    vi.stubGlobal("fetch", fetcher);
    const user = userEvent.setup();
    render(<AccountWorkbench locale="en" />);
    await user.type(
      await screen.findByLabelText(/Type exactly: DELETE MY ACCOUNT/),
      "DELETE MY ACCOUNT",
    );
    await user.click(
      screen.getByRole("button", { name: "Permanently delete account" }),
    );
    expect(
      await screen.findByText(/The account and all sessions were deleted/),
    ).toBeVisible();
    expect(screen.getByText(/Local tools remain account-free/)).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Sign in or create an account" }),
    ).toBeVisible();
    expect(lifecycleMocks.removeLocalState).toHaveBeenCalledWith(accountId);
  });
});
