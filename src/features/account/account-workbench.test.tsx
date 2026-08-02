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

import { AccountWorkbench } from "./account-workbench";

const accountId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";

describe("AccountWorkbench", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    authMocks.magicLink.mockReset().mockResolvedValue({ error: null });
    authMocks.social.mockReset().mockResolvedValue({ error: null });
    authMocks.signOut.mockReset().mockResolvedValue({ error: null });
    authMocks.revokeSessions.mockReset().mockResolvedValue({ error: null });
    billingMocks.navigate.mockReset().mockReturnValue(true);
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
            schemaVersion: 2,
            accountId,
            plan: "free",
            billingState: "none",
            features: [],
            access: { workflowSync: "none", workflowSyncEndsAt: null },
            limits: {
              workflowSyncRecords: 0,
              workflowSyncBytes: 0,
              workflowSyncWritesPerHour: 0,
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
      );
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
            schemaVersion: 2,
            accountId,
            plan: "free",
            billingState: "none",
            features: [],
            access: { workflowSync: "none", workflowSyncEndsAt: null },
            limits: {
              workflowSyncRecords: 0,
              workflowSyncBytes: 0,
              workflowSyncWritesPerHour: 0,
            },
            revision: 1,
            issuedAt: Date.now(),
            expiresAt: Date.now() + 60_000,
          },
          workflowSync: { read: false, write: false },
        }),
      )
      .mockResolvedValueOnce(Response.json({ ok: true, sessions: [] }))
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
    const [path, init] = fetcher.mock.calls[2] as [string, RequestInit];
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
            schemaVersion: 2,
            accountId,
            plan: "pro",
            billingState: "past_due",
            features: ["encrypted-workflow-sync"],
            access: {
              workflowSync: "read",
              workflowSyncEndsAt: Date.now() + 60_000,
            },
            limits: {
              workflowSyncRecords: 50,
              workflowSyncBytes: 2 * 1_024 * 1_024,
              workflowSyncWritesPerHour: 0,
            },
            revision: 2,
            issuedAt: Date.now(),
            expiresAt: Date.now() + 60_000,
          },
          workflowSync: { read: true, write: false },
        }),
      )
      .mockResolvedValueOnce(Response.json({ ok: true, sessions: [] }))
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
    const [path, init] = fetcher.mock.calls[2] as [string, RequestInit];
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
});
