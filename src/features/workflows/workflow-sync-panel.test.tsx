import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { AccountAccessApiResponse } from "@/lib/auth/account-api";
import { proContractSchemaVersion } from "@/lib/pro/contracts";
import {
  encryptSavedWorkflowForSync,
  generateWorkflowSyncKey,
} from "@/lib/pro/workflow-sync-crypto";
import { createWorkflowSyncVerificationWorkflow } from "@/lib/pro/workflow-sync-verification";
import { MemorySavedWorkflowStore } from "@/lib/workspace/saved-workflow-storage";
import { createSavedWorkflow } from "@/lib/workspace/saved-workflows";
import { MemoryWorkflowSyncStateStore } from "@/lib/workflow-sync/state-storage";
import { beginWorkflowSyncEnrollment } from "@/lib/workflow-sync/enrollment";
import {
  syncTestAccountId,
  syncTestDeviceId,
  syncTestEntitlement,
  syncTestRequestId,
  syncTestResourceId,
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

const readOnlyAccountAccess: AccountAccessApiResponse = {
  ...accountAccess,
  entitlement: syncTestEntitlement("read"),
  workflowSync: { read: true, write: false },
};

const firstCursor = "A".repeat(32);
const secondCursor = "B".repeat(32);
const thirdCursor = "C".repeat(32);

function requestUrl(input: string | URL | Request) {
  return new URL(String(input), "https://example.test");
}

function listResponse(records: unknown[] = [], cursor = firstCursor) {
  return Response.json({
    schemaVersion: proContractSchemaVersion,
    records,
    cursor,
    serverTime: 1_000,
  });
}

function record(etag: string, item: unknown) {
  return { schemaVersion: proContractSchemaVersion, etag, item };
}

function idFactory(start: number) {
  let next = start;
  return () => syncTestRequestId(next++);
}

function makeWorkflow(
  name: string,
  updatedAt: number,
  id = syncTestResourceId,
) {
  const result = createSavedWorkflow(
    name,
    ["json-formatter", "yaml-formatter"],
    {
      id,
      createId: idFactory(updatedAt),
      createdAt: 1_000,
      now: updatedAt,
    },
  );
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

async function fixedKey(fill = 7) {
  const generated = await generateWorkflowSyncKey(() =>
    new Uint8Array(32).fill(fill),
  );
  if (!generated.ok) throw new Error(generated.error);
  return generated.value;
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

  it("recovers a device from the recovery code UI and syncs its ciphertext", async () => {
    const user = userEvent.setup();
    const generated = await fixedKey();
    const marker = createWorkflowSyncVerificationWorkflow(
      syncTestAccountId,
      1_000,
    );
    if (!marker) throw new Error("marker");
    const encryptedMarker = await encryptSavedWorkflowForSync(marker, {
      ownerId: syncTestAccountId,
      deviceId: syncTestDeviceId,
      key: generated.key,
      randomBytes: () => new Uint8Array(12).fill(3),
    });
    if (!encryptedMarker.ok) throw new Error(encryptedMarker.error);
    const stateStore = new MemoryWorkflowSyncStateStore();
    const putCalls: RequestInit[] = [];
    const fetcherMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/account/access") return Response.json(accountAccess);
        if (init?.method === "PUT") {
          putCalls.push(init);
          return new Response(null, {
            status: 201,
            headers: { ETag: '"revision:1"' },
          });
        }
        const parsed = requestUrl(input);
        if (parsed.searchParams.get("limit") === "50") {
          return listResponse(
            [record('"revision:1"', encryptedMarker.value)],
            firstCursor,
          );
        }
        const cursor = parsed.searchParams.get("cursor");
        if (cursor === null) {
          return listResponse(
            [record('"revision:1"', encryptedMarker.value)],
            firstCursor,
          );
        }
        if (cursor === firstCursor) {
          return listResponse([], secondCursor);
        }
        throw new Error(`Unexpected list request: ${url}`);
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

    expect(
      await screen.findByText("Enter the recovery code for this device"),
    ).toBeVisible();
    const input = screen.getByLabelText("Re-enter the full recovery code");
    await user.type(input, "A".repeat(43));
    await user.click(
      screen.getByRole("button", { name: "Verify and connect" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The recovery code is incorrect",
    );
    expect(await stateStore.readState(syncTestAccountId)).toBeNull();

    await user.clear(input);
    await user.type(input, generated.recoveryCode);
    await user.click(
      screen.getByRole("button", { name: "Verify and connect" }),
    );
    expect(await screen.findByText("This device is connected")).toBeVisible();
    await waitFor(async () => {
      const stored = await stateStore.readState(syncTestAccountId);
      expect(stored?.cursor).toBe(secondCursor);
      expect(stored?.lastSyncedAt).not.toBeNull();
    });
    expect(
      (await stateStore.readState(syncTestAccountId))?.key.extractable,
    ).toBe(false);
    expect(putCalls).toHaveLength(0);
    expect(onWorkflowsChanged).not.toHaveBeenCalled();
  });

  it("shows all conflict choices and saves a local copy without uploading plaintext", async () => {
    const user = userEvent.setup();
    const generated = await fixedKey();
    const localVersion = makeWorkflow("Local edit", 3_000);
    const remoteVersion = makeWorkflow("Remote edit", 4_000);
    const encryptedRemote = await encryptSavedWorkflowForSync(remoteVersion, {
      ownerId: syncTestAccountId,
      deviceId: syncTestDeviceId,
      key: generated.key,
      randomBytes: () => new Uint8Array(12).fill(5),
    });
    if (!encryptedRemote.ok) throw new Error(encryptedRemote.error);
    const stateStore = new MemoryWorkflowSyncStateStore();
    await stateStore.writeState({
      schemaVersion: 1,
      accountId: syncTestAccountId,
      deviceId: syncTestDeviceId,
      keyVersion: 1,
      key: generated.key,
      cursor: firstCursor,
      enabledAt: 1_000,
      lastSyncedAt: null,
      resources: [
        {
          resourceId: syncTestResourceId,
          etag: '"revision:1"',
          remoteKind: "encrypted-workflow",
          localUpdatedAt: 2_000,
        },
      ],
      pending: [],
    });
    const workflowStore = new MemorySavedWorkflowStore();
    await workflowStore.writeWorkflow(localVersion);
    const putBodies: string[] = [];
    const fetcherMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/account/access") return Response.json(accountAccess);
        if (init?.method === "PUT") {
          const ifMatch = new Headers(init.headers).get("if-match");
          if (ifMatch !== null) expect(ifMatch).toBe('"revision:2"');
          putBodies.push(String(init.body));
          return new Response(null, {
            status: ifMatch === null ? 201 : 204,
            headers: {
              ETag: ifMatch === null ? '"revision:4"' : '"revision:3"',
            },
          });
        }
        const cursor = requestUrl(input).searchParams.get("cursor");
        if (cursor === firstCursor) {
          return listResponse(
            [record('"revision:2"', encryptedRemote.value)],
            secondCursor,
          );
        }
        if (cursor === secondCursor) {
          return listResponse([], thirdCursor);
        }
        throw new Error(`Unexpected list request: ${url}`);
      },
    );

    render(
      <WorkflowSyncPanel
        locale="en"
        workflowStore={workflowStore}
        localRevision={0}
        onWorkflowsChanged={vi.fn()}
        fetcher={fetcherMock as typeof fetch}
        stateStoreFactory={async () => stateStore}
      />,
    );

    expect(
      await screen.findByText("Choose which version to keep"),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Keep local" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Keep remote" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Save local as copy" }),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Save local as copy" }),
    );
    await waitFor(() =>
      expect(screen.queryByText("Choose which version to keep")).toBeNull(),
    );
    await waitFor(async () => {
      const stored = await stateStore.readState(syncTestAccountId);
      expect(stored?.cursor).toBe(thirdCursor);
    });
    expect(
      (await workflowStore.listWorkflows())
        .map((workflow) => workflow.name)
        .sort(),
    ).toEqual(["Local edit (conflict copy)", "Remote edit"]);
    expect(putBodies).toHaveLength(1);
    expect(putBodies[0]).not.toContain("Local edit");
    expect(putBodies[0]).not.toContain("conflict copy");
    expect(putBodies[0]).toContain('"ciphertext"');
  });

  it("explains read-only setup when no existing encrypted data can be created", async () => {
    const fetcherMock = vi.fn(async (input: string | URL | Request) =>
      String(input) === "/api/account/access"
        ? Response.json(readOnlyAccountAccess)
        : listResponse(),
    );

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

    expect(
      await screen.findByText(
        /Current access can only read existing ciphertext/,
      ),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Enable encrypted sync" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Sync now" })).toBeNull();
  });

  it("shows read-only access on an existing device and syncs without writes", async () => {
    const generated = await fixedKey();
    const stateStore = new MemoryWorkflowSyncStateStore();
    await stateStore.writeState({
      schemaVersion: 1,
      accountId: syncTestAccountId,
      deviceId: syncTestDeviceId,
      keyVersion: 1,
      key: generated.key,
      cursor: null,
      enabledAt: 1_000,
      lastSyncedAt: null,
      resources: [],
      pending: [],
    });
    const writes: string[] = [];
    const fetcherMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        if (String(input) === "/api/account/access") {
          return Response.json(readOnlyAccountAccess);
        }
        const method = init?.method ?? "GET";
        if (method !== "GET") writes.push(method);
        return listResponse();
      },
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

    expect(await screen.findByText("This device is connected")).toBeVisible();
    expect(screen.getByText("Read only")).toBeVisible();
    expect(screen.queryByText("Read and write")).toBeNull();
    expect(await screen.findByText("Sync complete")).toBeVisible();
    await waitFor(async () => {
      const stored = await stateStore.readState(syncTestAccountId);
      expect(stored?.cursor).toBe(firstCursor);
      expect(stored?.lastSyncedAt).not.toBeNull();
    });
    expect(writes).toHaveLength(0);
  });
});
