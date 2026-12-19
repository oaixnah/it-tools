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
import {
  createWorkflowSyncPanelController,
  type WorkflowSyncPanelState,
} from "./panel-controller";
import {
  MemoryWorkflowSyncStateStore,
  type WorkflowSyncAccountState,
  type WorkflowSyncStateStore,
} from "./state-storage";
import {
  syncTestAccountId,
  syncTestDeviceId,
  syncTestEnvelope,
  syncTestEntitlement,
  syncTestRequestId,
  syncTestResourceId,
} from "./test-fixtures";

const firstCursor = "A".repeat(32);
const secondCursor = "B".repeat(32);
const thirdCursor = "C".repeat(32);
const remoteResourceId = "00000000-0000-4000-8000-000000000004";

function access(
  accessLevel: "write" | "read" | "none" = "write",
): AccountAccessApiResponse {
  return {
    ok: true,
    authenticated: true,
    deploymentRegion: "global",
    methods: { emailMagicLink: true, github: false },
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
    entitlement: syncTestEntitlement(accessLevel),
    workflowSync: {
      read: accessLevel !== "none",
      write: accessLevel === "write",
    },
  };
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

async function generatedKey(fill = 7) {
  const generated = await generateWorkflowSyncKey(() =>
    new Uint8Array(32).fill(fill),
  );
  if (!generated.ok) throw new Error(generated.error);
  return generated.value;
}

async function syncKey() {
  return (await generatedKey()).key;
}

function listResponse(records: unknown[], cursor: string) {
  return Response.json({
    schemaVersion: proContractSchemaVersion,
    records,
    cursor,
    serverTime: 10_000,
  });
}

function record(etag: string, item: unknown) {
  return { schemaVersion: proContractSchemaVersion, etag, item };
}

function requestUrl(input: string | URL | Request) {
  return new URL(String(input), "https://example.test");
}

async function waitForState(
  controller: ReturnType<typeof createWorkflowSyncPanelController>,
  predicate: (state: WorkflowSyncPanelState) => boolean,
) {
  if (predicate(controller.getState())) return controller.getState();
  await new Promise<void>((resolve, reject) => {
    let unsubscribe = () => {};
    const timeout = setTimeout(() => {
      unsubscribe();
      reject(new Error("Timed out waiting for controller state."));
    }, 1_000);
    unsubscribe = controller.subscribe(() => {
      if (predicate(controller.getState())) {
        clearTimeout(timeout);
        unsubscribe();
        resolve();
      }
    });
  });
  return controller.getState();
}

async function baseState(
  overrides: Partial<WorkflowSyncAccountState> = {},
): Promise<WorkflowSyncAccountState> {
  return {
    schemaVersion: 1,
    accountId: syncTestAccountId,
    deviceId: syncTestDeviceId,
    keyVersion: 1,
    key: await syncKey(),
    cursor: null,
    enabledAt: 1_000,
    lastSyncedAt: null,
    resources: [],
    pending: [],
    ...overrides,
  };
}

describe("workflow sync panel controller", () => {
  it("enables sync only after full recovery-code confirmation, then auto-syncs ciphertext", async () => {
    const stateStore = new MemoryWorkflowSyncStateStore();
    const workflowStore = new MemorySavedWorkflowStore();
    const localWorkflow = makeWorkflow("Local note", 2_000);
    await workflowStore.writeWorkflow(localWorkflow);
    const onWorkflowsChanged = vi.fn();
    const puts: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        if (String(input) === "/api/account/access") {
          return Response.json(access("write"));
        }
        if (init?.method === "PUT") {
          puts.push({ url: String(input), init });
          return new Response(null, {
            status: 201,
            headers: { ETag: '"revision:1"' },
          });
        }
        return listResponse([], firstCursor);
      },
    );
    const controller = createWorkflowSyncPanelController({
      workflowStore,
      fetcher: fetcher as unknown as typeof fetch,
      stateStoreFactory: async () => stateStore,
      onWorkflowsChanged,
      isOnline: () => true,
    });

    await controller.start();
    expect(controller.getState().remote).toEqual({
      marker: null,
      hasRemoteData: false,
    });
    await controller.startEnrollment();
    const generated = controller.getState().generated;
    expect(generated?.recoveryCode.length).toBeGreaterThan(20);
    expect(await stateStore.readState(syncTestAccountId)).toBeNull();
    expect(puts).toHaveLength(0);

    controller.setConfirmation(`${generated!.recoveryCode}x`);
    await controller.finishEnrollment();
    expect(controller.getState().notice).toBe("invalid-recovery");
    expect(await stateStore.readState(syncTestAccountId)).toBeNull();
    expect(puts).toHaveLength(0);

    controller.setConfirmation(generated!.recoveryCode);
    await controller.finishEnrollment();
    const final = await waitForState(
      controller,
      (state) =>
        state.notice === "synced" &&
        Boolean(
          state.state?.resources.some(
            (resource) => resource.resourceId === localWorkflow.id,
          ),
        ),
    );
    expect(final.generated).toBeNull();
    expect(final.confirmation).toBe("");
    const stored = await stateStore.readState(syncTestAccountId);
    expect(stored?.key.extractable).toBe(false);
    expect(stored?.keyVersion).toBe(1);
    expect(puts.length).toBeGreaterThanOrEqual(2);
    const markerPut = puts[0]!;
    expect(markerPut.url).toContain("/api/sync/workflows/");
    expect(String(markerPut.init?.body)).not.toContain(generated!.recoveryCode);
    expect(
      new Headers(markerPut.init?.headers).get("x-workflow-sync-key-version"),
    ).toBe("1");
    const workflowPut = puts.find((put) =>
      put.url.endsWith(`/${localWorkflow.id}`),
    );
    expect(workflowPut).toBeDefined();
    const workflowBody = String(workflowPut?.init?.body);
    expect(workflowBody).not.toContain("Local note");
    expect(workflowBody).not.toContain("json-formatter");
    expect(workflowBody).toContain('"ciphertext"');
    expect(onWorkflowsChanged).toHaveBeenCalledTimes(1);
    controller.stop();
  });

  it("recovers a device from an existing marker only after validating the recovery code", async () => {
    const generated = await generatedKey();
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
    const workflowStore = new MemorySavedWorkflowStore();
    const onWorkflowsChanged = vi.fn();
    let listCalls = 0;
    let putCalls = 0;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        if (String(input) === "/api/account/access") {
          return Response.json(access("write"));
        }
        if (init?.method === "PUT") {
          putCalls += 1;
          return new Response(null, {
            status: 201,
            headers: { ETag: '"revision:1"' },
          });
        }
        listCalls += 1;
        const url = requestUrl(input);
        if (url.searchParams.get("limit") === "50") {
          return listResponse(
            [record('"revision:1"', encryptedMarker.value)],
            firstCursor,
          );
        }
        const cursor = url.searchParams.get("cursor");
        if (cursor === null) {
          return listResponse(
            [record('"revision:1"', encryptedMarker.value)],
            firstCursor,
          );
        }
        return listResponse([], secondCursor);
      },
    );
    const controller = createWorkflowSyncPanelController({
      workflowStore,
      fetcher: fetcher as unknown as typeof fetch,
      stateStoreFactory: async () => stateStore,
      onWorkflowsChanged,
      isOnline: () => true,
    });

    await controller.start();
    expect(controller.getState().remote?.marker).toEqual(encryptedMarker.value);
    controller.setRecoveryCode("A".repeat(43));
    await controller.recover();
    expect(controller.getState().notice).toBe("invalid-recovery");
    expect(await stateStore.readState(syncTestAccountId)).toBeNull();

    controller.setRecoveryCode(generated.recoveryCode);
    await controller.recover();
    const final = await waitForState(
      controller,
      (state) =>
        state.notice === "synced" &&
        state.state?.cursor === secondCursor &&
        state.recoveryCode === "",
    );
    expect(final.state?.keyVersion).toBe(1);
    expect(
      (await stateStore.readState(syncTestAccountId))?.key.extractable,
    ).toBe(false);
    expect(listCalls).toBe(3);
    expect(putCalls).toBe(0);
    expect(onWorkflowsChanged).not.toHaveBeenCalled();
    controller.stop();
  });

  it.each(["local", "remote", "copy"] as const)(
    "resolves a sync conflict with the %s choice",
    async (choice) => {
      const key = await syncKey();
      const localVersion = makeWorkflow("Local edit", 3_000);
      const remoteVersion = makeWorkflow("Remote edit", 4_000);
      const encryptedRemote = await encryptSavedWorkflowForSync(remoteVersion, {
        ownerId: syncTestAccountId,
        deviceId: syncTestDeviceId,
        key,
        randomBytes: () => new Uint8Array(12).fill(5),
      });
      if (!encryptedRemote.ok) throw new Error(encryptedRemote.error);
      const syncState = await baseState({
        cursor: firstCursor,
        resources: [
          {
            resourceId: syncTestResourceId,
            etag: '"revision:1"',
            remoteKind: "encrypted-workflow",
            localUpdatedAt: 2_000,
          },
        ],
      });
      const stateStore = new MemoryWorkflowSyncStateStore();
      await stateStore.writeState(syncState);
      const workflowStore = new MemorySavedWorkflowStore();
      await workflowStore.writeWorkflow(localVersion);
      const onWorkflowsChanged = vi.fn();
      const calls: Array<{
        method: string;
        url: string;
        init?: RequestInit;
      }> = [];
      const fetcher = vi.fn(
        async (input: string | URL | Request, init?: RequestInit) => {
          const url = String(input);
          const method = init?.method ?? "GET";
          calls.push({ method, url, init });
          if (url === "/api/account/access") {
            return Response.json(access("write"));
          }
          if (method === "PUT") {
            const ifMatch = new Headers(init?.headers).get("if-match");
            if (ifMatch !== null) expect(ifMatch).toBe('"revision:2"');
            return new Response(null, {
              status: ifMatch === null ? 201 : 204,
              headers: {
                ETag: ifMatch === null ? '"revision:4"' : '"revision:3"',
              },
            });
          }
          const parsed = requestUrl(input);
          const cursor = parsed.searchParams.get("cursor");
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
      const controller = createWorkflowSyncPanelController({
        workflowStore,
        fetcher: fetcher as unknown as typeof fetch,
        stateStoreFactory: async () => stateStore,
        onWorkflowsChanged,
        isOnline: () => true,
      });

      await controller.start();
      const conflicted = await waitForState(controller, (state) =>
        Boolean(state.conflict),
      );
      expect(conflicted.conflict).toMatchObject({
        kind: "local-edit-remote-edit",
        resourceId: syncTestResourceId,
      });
      expect(conflicted.notice).toBe("idle");

      await controller.resolveConflict(choice, "副本");
      const final = await waitForState(
        controller,
        (state) =>
          state.conflict === null &&
          state.state?.cursor === thirdCursor &&
          state.notice === "synced",
      );
      expect(final.state?.lastSyncedAt).not.toBeNull();
      const names = (await workflowStore.listWorkflows())
        .map((workflow) => workflow.name)
        .sort();
      if (choice === "local") expect(names).toEqual(["Local edit"]);
      if (choice === "remote") expect(names).toEqual(["Remote edit"]);
      if (choice === "copy") {
        expect(names).toEqual(["Local edit (副本)", "Remote edit"]);
      }
      const putCalls = calls.filter((call) => call.method === "PUT");
      expect(putCalls).toHaveLength(choice === "remote" ? 0 : 1);
      if (choice !== "remote") {
        const body = String(putCalls[0]?.init?.body);
        expect(body).not.toContain("Local edit");
        expect(body).toContain('"ciphertext"');
      }
      expect(onWorkflowsChanged).toHaveBeenCalledTimes(
        choice === "copy" ? 2 : 1,
      );
      controller.stop();
    },
  );

  it("reads remote changes during a read-only window without sending local or pending changes", async () => {
    const key = await syncKey();
    const localVersion = makeWorkflow("Local edit", 3_000);
    const remoteVersion = makeWorkflow(
      "Remote shared",
      4_000,
      remoteResourceId,
    );
    const encryptedRemote = await encryptSavedWorkflowForSync(remoteVersion, {
      ownerId: syncTestAccountId,
      deviceId: syncTestDeviceId,
      key,
      randomBytes: () => new Uint8Array(12).fill(6),
    });
    if (!encryptedRemote.ok) throw new Error(encryptedRemote.error);
    const syncState = await baseState({
      cursor: firstCursor,
      pending: [
        {
          requestId: syncTestRequestId(100),
          operation: "put",
          preconditionEtag: null,
          item: syncTestEnvelope(),
        },
      ],
    });
    const stateStore = new MemoryWorkflowSyncStateStore();
    await stateStore.writeState(syncState);
    const workflowStore = new MemorySavedWorkflowStore();
    await workflowStore.writeWorkflow(localVersion);
    const onWorkflowsChanged = vi.fn();
    const writes: string[] = [];
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/account/access") {
          return Response.json(access("read"));
        }
        const method = init?.method ?? "GET";
        if (method !== "GET") {
          writes.push(method);
          throw new Error(`Unexpected write: ${method} ${url}`);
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
    const controller = createWorkflowSyncPanelController({
      workflowStore,
      fetcher: fetcher as unknown as typeof fetch,
      stateStoreFactory: async () => stateStore,
      onWorkflowsChanged,
      isOnline: () => true,
    });

    await controller.start();
    const final = await waitForState(
      controller,
      (state) =>
        state.notice === "synced" &&
        state.state?.cursor === thirdCursor &&
        state.state.lastSyncedAt !== null,
    );
    expect(final.access).toMatchObject({
      ok: true,
      authenticated: true,
      workflowSync: { read: true, write: false },
    });
    expect(final.state?.pending).toHaveLength(1);
    expect(final.state?.pending[0]?.requestId).toBe(syncTestRequestId(100));
    expect(final.state?.resources).toMatchObject([
      {
        resourceId: remoteResourceId,
        etag: '"revision:2"',
        remoteKind: "encrypted-workflow",
      },
    ]);
    expect(writes).toHaveLength(0);
    expect(
      (await workflowStore.listWorkflows())
        .map((workflow) => workflow.name)
        .sort(),
    ).toEqual(["Local edit", "Remote shared"]);
    expect(onWorkflowsChanged).toHaveBeenCalledTimes(1);
    controller.stop();
  });

  it("retries remote enrollment discovery after a transient failure", async () => {
    const stateStore = new MemoryWorkflowSyncStateStore();
    const workflowStore = new MemorySavedWorkflowStore();
    const listResponses = [
      () => new Response("bad gateway", { status: 502 }),
      () => listResponse([], firstCursor),
    ];
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      if (String(input) === "/api/account/access") {
        return Response.json(access("write"));
      }
      return listResponses.shift()!();
    });
    const controller = createWorkflowSyncPanelController({
      workflowStore,
      fetcher: fetcher as unknown as typeof fetch,
      stateStoreFactory: async () => stateStore,
      onWorkflowsChanged: vi.fn(),
      isOnline: () => true,
    });

    await controller.start();
    expect(controller.getState().remote).toBeNull();
    expect(controller.getState().notice).toBe("error");
    await controller.retryDiscovery();
    expect(controller.getState()).toMatchObject({
      remote: { marker: null, hasRemoteData: false },
      notice: "idle",
    });
    expect(listResponses).toHaveLength(0);
    controller.stop();
  });

  it("retries a failed sync through syncNow", async () => {
    const stateStore = new MemoryWorkflowSyncStateStore();
    await stateStore.writeState(await baseState({ cursor: firstCursor }));
    const workflowStore = new MemorySavedWorkflowStore();
    let listCalls = 0;
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      if (String(input) === "/api/account/access") {
        return Response.json(access("write"));
      }
      listCalls += 1;
      return listCalls === 1
        ? new Response("bad gateway", { status: 502 })
        : listResponse([], secondCursor);
    });
    const onWorkflowsChanged = vi.fn();
    const controller = createWorkflowSyncPanelController({
      workflowStore,
      fetcher: fetcher as unknown as typeof fetch,
      stateStoreFactory: async () => stateStore,
      onWorkflowsChanged,
      isOnline: () => true,
    });

    await controller.start();
    const failed = await waitForState(
      controller,
      (state) => state.notice === "error",
    );
    expect(failed.state?.lastSyncedAt).toBeNull();
    await controller.syncNow();
    const final = controller.getState();
    expect(final.notice).toBe("synced");
    expect(final.state?.cursor).toBe(secondCursor);
    expect(final.state?.lastSyncedAt).not.toBeNull();
    expect(listCalls).toBe(2);
    expect(onWorkflowsChanged).not.toHaveBeenCalled();
    controller.stop();
  });

  it("pauses automatic sync offline and resumes when online returns", async () => {
    const stateStore = new MemoryWorkflowSyncStateStore();
    await stateStore.writeState(await baseState({ cursor: firstCursor }));
    const workflowStore = new MemorySavedWorkflowStore();
    let listCalls = 0;
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      if (String(input) === "/api/account/access") {
        return Response.json(access("write"));
      }
      listCalls += 1;
      return listResponse([], secondCursor);
    });
    const controller = createWorkflowSyncPanelController({
      workflowStore,
      fetcher: fetcher as unknown as typeof fetch,
      stateStoreFactory: async () => stateStore,
      onWorkflowsChanged: vi.fn(),
    });

    controller.setOnline(false);
    await controller.start();
    expect(listCalls).toBe(0);
    expect(controller.getState().state?.cursor).toBe(firstCursor);

    controller.setOnline(true);
    const synced = await waitForState(
      controller,
      (state) =>
        state.notice === "synced" && state.state?.cursor === secondCursor,
    );
    expect(synced.state?.lastSyncedAt).not.toBeNull();
    expect(listCalls).toBe(1);

    controller.setOnline(false);
    await controller.syncNow();
    expect(listCalls).toBe(1);
    expect(controller.getState().notice).toBe("synced");
    controller.stop();
  });

  it("keeps local workflows available and skips discovery when durable key storage is unavailable", async () => {
    const workflowStore = new MemorySavedWorkflowStore();
    const fetcher = vi.fn(async () => Response.json(access("write")));
    const controller = createWorkflowSyncPanelController({
      workflowStore,
      fetcher: fetcher as unknown as typeof fetch,
      stateStoreFactory: async () => null,
      onWorkflowsChanged: vi.fn(),
      isOnline: () => true,
    });

    await controller.start();
    expect(controller.getState()).toMatchObject({
      access: access("write"),
      state: null,
      storeReady: false,
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    controller.stop();
  });

  it("invokes injected fetcher and state store factory without binding the controller as receiver", async () => {
    const workflowStore = new MemorySavedWorkflowStore();
    const receivers: unknown[] = [];
    const fetcher = function (this: unknown, input: string | URL | Request) {
      receivers.push(this);
      if (this !== undefined) throw new TypeError("Illegal invocation");
      if (String(input) === "/api/account/access") {
        return Promise.resolve(Response.json(access("write")));
      }
      return Promise.resolve(listResponse([], firstCursor));
    } as unknown as typeof fetch;
    const stateStore = new MemoryWorkflowSyncStateStore();
    const stateStoreFactory = function (this: unknown) {
      receivers.push(this);
      if (this !== undefined) throw new TypeError("Illegal invocation");
      return Promise.resolve(stateStore);
    } as unknown as () => Promise<WorkflowSyncStateStore | null>;
    const controller = createWorkflowSyncPanelController({
      workflowStore,
      fetcher,
      stateStoreFactory,
      onWorkflowsChanged: vi.fn(),
      isOnline: () => true,
    });

    await controller.start();
    expect(controller.getState()).toMatchObject({
      access: access("write"),
      remote: { marker: null, hasRemoteData: false },
      notice: "idle",
    });
    expect(receivers).toEqual([undefined, undefined, undefined]);
    controller.stop();
  });
});
