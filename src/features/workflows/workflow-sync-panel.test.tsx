import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { AccountAccessApiResponse } from "@/lib/auth/account-api";
import { proContractSchemaVersion } from "@/lib/pro/contracts";
import { MemorySavedWorkflowStore } from "@/lib/workspace/saved-workflow-storage";
import { MemoryWorkflowSyncStateStore } from "@/lib/workflow-sync/state-storage";
import { beginWorkflowSyncEnrollment } from "@/lib/workflow-sync/enrollment";
import {
  syncTestAccountId,
  syncTestDeviceId,
} from "@/lib/workflow-sync/test-fixtures";
import { WorkflowSyncPanel } from "./workflow-sync-panel";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("sonner", () => ({ toast }));

vi.mock("@/components/layout/offline-link", () => ({
  OfflineLink: ({
    href,
    children,
    ...props
  }: React.ComponentProps<"a"> & { href: string }) => (
    <a href={String(href)} {...props}>
      {children}
    </a>
  ),
}));

const accountAccess: AccountAccessApiResponse = {
  ok: true,
  authenticated: true,
  deploymentRegion: "global",
  methods: {
    emailMagicLink: true,
    github: false,
  },
  billing: { checkout: true, portal: true },
  accountLifecycle: {
    resetSyncKey: true,
    deleteAccount: true,
    syncKeyVersion: 1,
  },
  session: {
    schemaVersion: 1,
    sessionId: syncTestDeviceId,
    accountId: syncTestAccountId,
    authenticationMethod: "email-magic-link",
    createdAt: 1,
    lastVerifiedAt: 1,
    expiresAt: 10_000,
  },
  entitlement: {
    schemaVersion: 3,
    accountId: syncTestAccountId,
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
    issuedAt: 1,
    expiresAt: 10_000,
  },
  workflowSync: { read: true, write: true },
};

const freeAccountAccess: AccountAccessApiResponse = {
  ...accountAccess,
  entitlement: {
    ...accountAccess.entitlement,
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
  },
  workflowSync: { read: false, write: false },
};

function listResponse() {
  return Response.json({
    schemaVersion: proContractSchemaVersion,
    records: [],
    cursor: "A".repeat(32),
    serverTime: 1_000,
  });
}

describe("WorkflowSyncPanel", () => {
  it("offers Pro context to Free accounts without gating local workflows", async () => {
    render(
      <WorkflowSyncPanel
        locale="en"
        workflowStore={new MemorySavedWorkflowStore()}
        localRevision={0}
        onWorkflowsChanged={vi.fn()}
        fetcher={vi.fn(async () => Response.json(freeAccountAccess))}
      />,
    );

    expect(
      await screen.findByText("Pro adds encrypted workflow sync"),
    ).toBeVisible();
    expect(
      screen.getByText(/Free still saves up to 50 local workflows/),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Learn about Pro" }),
    ).toHaveAttribute("href", "/en/pro");
  });

  it("does not ask an existing Pro account to upgrade when sync is unavailable", async () => {
    render(
      <WorkflowSyncPanel
        locale="en"
        workflowStore={new MemorySavedWorkflowStore()}
        localRevision={0}
        onWorkflowsChanged={vi.fn()}
        fetcher={vi.fn(async () =>
          Response.json({
            ...accountAccess,
            workflowSync: { read: false, write: false },
          }),
        )}
      />,
    );

    expect(await screen.findByText("Sync is not available yet")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Learn about Pro" })).toBeNull();
  });

  it("requires full recovery-code confirmation before persisting or uploading", async () => {
    const user = userEvent.setup();
    const stateStore = new MemoryWorkflowSyncStateStore();
    const fetcherMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/account/access") return Response.json(accountAccess);
        if (init?.method === "PUT") {
          return new Response(null, {
            status: 201,
            headers: { ETag: '"revision:1"' },
          });
        }
        return listResponse();
      },
    );
    const onWorkflowsChanged = vi.fn();

    render(
      <WorkflowSyncPanel
        locale="en"
        workflowStore={new MemorySavedWorkflowStore()}
        localRevision={0}
        onWorkflowsChanged={onWorkflowsChanged}
        fetcher={fetcherMock as typeof fetch}
        stateStoreFactory={async () => stateStore}
      />,
    );

    await user.click(
      await screen.findByRole("button", { name: "Enable encrypted sync" }),
    );
    const code = screen.getByTestId("workflow-sync-recovery-code").textContent!;
    expect(code.length).toBeGreaterThan(20);
    await user.click(
      screen.getByRole("button", { name: "Copy recovery code" }),
    );
    expect(await navigator.clipboard.readText()).toBe(code);
    expect(toast.success).toHaveBeenCalledWith("Copied to clipboard");
    expect(await stateStore.readState(syncTestAccountId)).toBeNull();
    expect(
      fetcherMock.mock.calls.some(([, init]) => init?.method === "PUT"),
    ).toBe(false);

    await user.click(
      screen.getByRole("button", { name: "Confirm and enable" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "recovery code is incorrect",
    );
    expect(await stateStore.readState(syncTestAccountId)).toBeNull();

    await user.type(
      screen.getByLabelText("Re-enter the full recovery code"),
      code,
    );
    await user.click(
      screen.getByRole("button", { name: "Confirm and enable" }),
    );
    expect(await screen.findByText("This device is connected")).toBeVisible();
    expect(
      (await stateStore.readState(syncTestAccountId))?.key.extractable,
    ).toBe(false);
    const putCall = fetcherMock.mock.calls.find(
      ([, init]) => init?.method === "PUT",
    );
    const body = String(putCall?.[1]?.body);
    expect(body).not.toContain(code);
    expect(body).not.toContain("IT Tools encrypted sync key check");
    expect(
      new Headers(putCall?.[1]?.headers).get("x-workflow-sync-key-version"),
    ).toBe("1");
  });

  it("keeps local workflows available when durable key storage is unavailable", async () => {
    const fetcherMock = vi.fn(async () => Response.json(accountAccess));
    render(
      <WorkflowSyncPanel
        locale="en"
        workflowStore={new MemorySavedWorkflowStore()}
        localRevision={0}
        onWorkflowsChanged={vi.fn()}
        fetcher={fetcherMock as typeof fetch}
        stateStoreFactory={async () => null}
      />,
    );

    expect(
      await screen.findByText(/Reliable IndexedDB is unavailable/),
    ).toBeVisible();
    expect(fetcherMock).toHaveBeenCalledTimes(1);
  });

  it("shows a retry path when remote enrollment discovery fails", async () => {
    const fetcherMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json(accountAccess))
      .mockResolvedValueOnce(new Response("bad gateway", { status: 502 }))
      .mockResolvedValueOnce(listResponse());
    render(
      <WorkflowSyncPanel
        locale="en"
        workflowStore={new MemorySavedWorkflowStore()}
        localRevision={0}
        onWorkflowsChanged={vi.fn()}
        fetcher={fetcherMock as typeof fetch}
        stateStoreFactory={async () => new MemoryWorkflowSyncStateStore()}
      />,
    );

    const retry = await screen.findByRole("button", { name: "Retry" });
    await userEvent.setup().click(retry);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Enable encrypted sync" }),
      ).toBeEnabled(),
    );
  });

  it("discards a stale local key when the server reset epoch advances", async () => {
    const generated = await beginWorkflowSyncEnrollment();
    if (!generated.ok) throw new Error(generated.error);
    const stateStore = new MemoryWorkflowSyncStateStore();
    await stateStore.writeState({
      schemaVersion: 1,
      accountId: syncTestAccountId,
      deviceId: syncTestDeviceId,
      keyVersion: 1,
      key: generated.value.key,
      cursor: null,
      enabledAt: 1,
      lastSyncedAt: null,
      resources: [],
      pending: [],
    });
    const resetAccess: AccountAccessApiResponse = {
      ...accountAccess,
      accountLifecycle: {
        ...accountAccess.accountLifecycle,
        syncKeyVersion: 2,
      },
    };
    const fetcherMock = vi.fn(async (input: string | URL | Request) =>
      String(input) === "/api/account/access"
        ? Response.json(resetAccess)
        : listResponse(),
    );

    render(
      <WorkflowSyncPanel
        locale="en"
        workflowStore={new MemorySavedWorkflowStore()}
        localRevision={0}
        onWorkflowsChanged={vi.fn()}
        fetcher={fetcherMock as typeof fetch}
        stateStoreFactory={async () => stateStore}
      />,
    );

    expect(
      await screen.findByRole("button", { name: "Enable encrypted sync" }),
    ).toBeEnabled();
    expect(await stateStore.readState(syncTestAccountId)).toBeNull();
  });
});
