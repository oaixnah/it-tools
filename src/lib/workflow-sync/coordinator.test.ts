import { describe, expect, it, vi } from "vitest";

import {
  createWorkflowSyncTombstone,
  type WorkflowSyncRecord,
} from "@/lib/pro/contracts";
import {
  encryptSavedWorkflowForSync,
  generateWorkflowSyncKey,
} from "@/lib/pro/workflow-sync-crypto";
import { createWorkflowSyncVerificationWorkflow } from "@/lib/pro/workflow-sync-verification";
import { MemorySavedWorkflowStore } from "@/lib/workspace/saved-workflow-storage";
import { createSavedWorkflow } from "@/lib/workspace/saved-workflows";
import {
  resolveWorkflowSyncConflict,
  synchronizeSavedWorkflows,
} from "./coordinator";
import {
  MemoryWorkflowSyncStateStore,
  type WorkflowSyncAccountState,
} from "./state-storage";
import {
  syncTestAccountId,
  syncTestDeviceId,
  syncTestRequestId,
  syncTestResourceId,
} from "./test-fixtures";

const firstCursor = "A".repeat(32);
const secondCursor = "B".repeat(32);

function idFactory(start = 600) {
  let next = start;
  return () => syncTestRequestId(next++);
}

function workflow(name: string, updatedAt: number, id = syncTestResourceId) {
  const result = createSavedWorkflow(
    name,
    ["json-formatter", "yaml-formatter"],
    { id, createId: idFactory(updatedAt), createdAt: 1_000, now: updatedAt },
  );
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

async function key() {
  const generated = await generateWorkflowSyncKey(() =>
    new Uint8Array(32).fill(7),
  );
  if (!generated.ok) throw new Error(generated.error);
  return generated.value.key;
}

async function state(overrides: Partial<WorkflowSyncAccountState> = {}) {
  return {
    schemaVersion: 1,
    accountId: syncTestAccountId,
    deviceId: syncTestDeviceId,
    keyVersion: 1,
    key: await key(),
    cursor: null,
    enabledAt: 1_000,
    lastSyncedAt: null,
    resources: [],
    pending: [],
    ...overrides,
  } satisfies WorkflowSyncAccountState;
}

function listResponse(records: unknown[], cursor: string) {
  return Response.json({
    schemaVersion: 1,
    records,
    cursor,
    serverTime: 10_000,
  });
}

describe("saved workflow sync coordinator", () => {
  it("verifies the key marker, persists cursors, and uploads only ciphertext", async () => {
    const syncState = await state();
    const marker = createWorkflowSyncVerificationWorkflow(
      syncTestAccountId,
      1_000,
    );
    if (!marker) throw new Error("marker");
    const encryptedMarker = await encryptSavedWorkflowForSync(marker, {
      ownerId: syncTestAccountId,
      deviceId: syncTestDeviceId,
      key: syncState.key,
      randomBytes: () => new Uint8Array(12).fill(1),
    });
    if (!encryptedMarker.ok) throw new Error(encryptedMarker.error);
    const local = new MemorySavedWorkflowStore();
    await local.writeWorkflow(workflow("Local JSON path", 2_000));
    const stateStore = new MemoryWorkflowSyncStateStore();
    await stateStore.writeState(syncState);
    const network = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) => {
        const calls = network.mock.calls.length;
        if (init?.method === "GET" && calls === 1) {
          return listResponse(
            [
              {
                schemaVersion: 1,
                etag: '"revision:1"',
                item: encryptedMarker.value,
              },
            ],
            firstCursor,
          );
        }
        if (init?.method === "GET") return listResponse([], secondCursor);
        return new Response(null, {
          status: 201,
          headers: { ETag: '"revision:1"' },
        });
      },
    );

    const result = await synchronizeSavedWorkflows({
      state: syncState,
      stateStore,
      workflowStore: local,
      fetcher: network as unknown as typeof fetch,
      now: 10_000,
      createId: idFactory(700),
    });
    expect(result).toMatchObject({ ok: true, conflict: null, changed: true });
    if (!result.ok) return;
    expect(result.state.cursor).toBe(secondCursor);
    expect(result.state.resources).toMatchObject([
      { resourceId: syncTestResourceId, etag: '"revision:1"' },
    ]);
    const putCall = network.mock.calls.find(
      ([, init]) => init?.method === "PUT",
    );
    const body = String(putCall?.[1]?.body);
    expect(body).not.toContain("Local JSON path");
    expect(body).not.toContain("json-formatter");
    expect(body).toContain('"ciphertext"');
  });

  it("stops the cursor at an edit conflict and accepts the explicit remote choice", async () => {
    const localVersion = workflow("Local edit", 3_000);
    const remoteVersion = workflow("Remote edit", 4_000);
    const syncState = await state({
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
    const encrypted = await encryptSavedWorkflowForSync(remoteVersion, {
      ownerId: syncTestAccountId,
      deviceId: syncTestDeviceId,
      key: syncState.key,
      randomBytes: () => new Uint8Array(12).fill(2),
    });
    if (!encrypted.ok) throw new Error(encrypted.error);
    const local = new MemorySavedWorkflowStore();
    await local.writeWorkflow(localVersion);
    const stateStore = new MemoryWorkflowSyncStateStore();
    await stateStore.writeState(syncState);
    const network = vi.fn(async () =>
      listResponse(
        [
          {
            schemaVersion: 1,
            etag: '"revision:2"',
            item: encrypted.value,
          },
        ],
        secondCursor,
      ),
    );

    const result = await synchronizeSavedWorkflows({
      state: syncState,
      stateStore,
      workflowStore: local,
      fetcher: network as unknown as typeof fetch,
      now: 10_000,
    });
    expect(result).toMatchObject({
      ok: true,
      state: { cursor: firstCursor },
      conflict: { kind: "local-edit-remote-edit" },
    });
    if (!result.ok || !result.conflict) return;
    const resolved = await resolveWorkflowSyncConflict({
      choice: "remote",
      state: result.state,
      conflict: result.conflict,
      stateStore,
      workflowStore: local,
    });
    expect(resolved).toMatchObject({
      ok: true,
      state: { cursor: secondCursor },
    });
    expect((await local.listWorkflows())[0]?.name).toBe("Remote edit");
  });

  it.each([
    ["local-delete-remote-edit", "remote-edit"],
    ["local-edit-remote-delete", "remote-delete"],
  ] as const)(
    "detects %s without advancing the cursor",
    async (kind, scenario) => {
      const localVersion = workflow("Local edit", 3_000);
      const syncState = await state({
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
      const local = new MemorySavedWorkflowStore();
      let item: WorkflowSyncRecord["item"];
      if (scenario === "remote-edit") {
        const encrypted = await encryptSavedWorkflowForSync(
          workflow("Remote edit", 4_000),
          {
            ownerId: syncTestAccountId,
            deviceId: syncTestDeviceId,
            key: syncState.key,
            randomBytes: () => new Uint8Array(12).fill(4),
          },
        );
        if (!encrypted.ok) throw new Error(encrypted.error);
        item = encrypted.value;
      } else {
        await local.writeWorkflow(localVersion);
        const tombstone = createWorkflowSyncTombstone({
          resourceId: syncTestResourceId,
          ownerId: syncTestAccountId,
          deviceId: syncTestDeviceId,
          deletedAt: 4_000,
        });
        if (!tombstone) throw new Error("tombstone");
        item = tombstone;
      }
      const stateStore = new MemoryWorkflowSyncStateStore();
      await stateStore.writeState(syncState);
      const network = vi.fn(async () =>
        listResponse(
          [{ schemaVersion: 1, etag: '"revision:2"', item }],
          secondCursor,
        ),
      );
      const result = await synchronizeSavedWorkflows({
        state: syncState,
        stateStore,
        workflowStore: local,
        fetcher: network as unknown as typeof fetch,
        now: 10_000,
      });
      expect(result).toMatchObject({
        ok: true,
        state: { cursor: firstCursor },
        conflict: { kind },
      });
    },
  );

  it("keeps a local version with a conditional write or saves it as a copy", async () => {
    const localVersion = workflow("Local edit", 3_000);
    const remoteVersion = workflow("Remote edit", 4_000);
    const syncState = await state({ cursor: firstCursor });
    const encrypted = await encryptSavedWorkflowForSync(remoteVersion, {
      ownerId: syncTestAccountId,
      deviceId: syncTestDeviceId,
      key: syncState.key,
      randomBytes: () => new Uint8Array(12).fill(5),
    });
    if (!encrypted.ok) throw new Error(encrypted.error);
    const conflict = {
      kind: "local-edit-remote-edit" as const,
      resourceId: syncTestResourceId,
      remoteRecord: {
        schemaVersion: 1 as const,
        etag: '"revision:2"',
        item: encrypted.value,
      },
      remoteWorkflow: remoteVersion,
      localWorkflow: localVersion,
      nextCursor: secondCursor,
    };

    const keepLocalStore = new MemorySavedWorkflowStore();
    await keepLocalStore.writeWorkflow(localVersion);
    const keepLocalStateStore = new MemoryWorkflowSyncStateStore();
    await keepLocalStateStore.writeState(syncState);
    const write = vi.fn(
      async () =>
        new Response(null, {
          status: 204,
          headers: { ETag: '"revision:3"' },
        }),
    );
    await expect(
      resolveWorkflowSyncConflict({
        choice: "local",
        state: syncState,
        conflict,
        stateStore: keepLocalStateStore,
        workflowStore: keepLocalStore,
        fetcher: write as unknown as typeof fetch,
        createId: () => syncTestRequestId(900),
      }),
    ).resolves.toMatchObject({
      ok: true,
      state: { cursor: secondCursor },
    });
    expect(String(write.mock.calls[0]?.[1]?.body)).not.toContain("Local edit");

    const copyStore = new MemorySavedWorkflowStore();
    await copyStore.writeWorkflow(localVersion);
    const copyStateStore = new MemoryWorkflowSyncStateStore();
    await copyStateStore.writeState(syncState);
    await expect(
      resolveWorkflowSyncConflict({
        choice: "copy",
        state: syncState,
        conflict,
        stateStore: copyStateStore,
        workflowStore: copyStore,
        createId: idFactory(950),
        now: 5_000,
      }),
    ).resolves.toMatchObject({ ok: true });
    expect(
      (await copyStore.listWorkflows()).map(({ name }) => name).sort(),
    ).toEqual(["Local edit (conflict copy)", "Remote edit"]);
  });

  it("keeps an exact ciphertext operation pending while offline", async () => {
    const local = new MemorySavedWorkflowStore();
    await local.writeWorkflow(workflow("Retry me", 2_000));
    const syncState = await state({ cursor: firstCursor });
    const stateStore = new MemoryWorkflowSyncStateStore();
    await stateStore.writeState(syncState);
    let reads = 0;
    const network = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) => {
        if (init?.method === "GET") {
          reads += 1;
          return listResponse([], firstCursor);
        }
        throw new TypeError("offline");
      },
    );
    const result = await synchronizeSavedWorkflows({
      state: syncState,
      stateStore,
      workflowStore: local,
      fetcher: network as unknown as typeof fetch,
      now: 10_000,
      createId: () => syncTestRequestId(800),
    });
    expect(reads).toBe(1);
    expect(result).toMatchObject({ ok: false, error: "OFFLINE" });
    const stored = await stateStore.readState(syncTestAccountId);
    expect(stored?.pending).toHaveLength(1);
    expect(stored?.pending[0]?.requestId).toBe(syncTestRequestId(800));
    expect(JSON.stringify(stored?.pending[0])).not.toContain("Retry me");
  });
});
