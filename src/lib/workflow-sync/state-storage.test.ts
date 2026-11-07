import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import { generateWorkflowSyncKey } from "@/lib/pro/workflow-sync-crypto";
import {
  createWorkflowSyncStateStore,
  isWorkflowSyncAccountState,
  MemoryWorkflowSyncStateStore,
  workflowSyncDatabaseName,
  type WorkflowSyncAccountState,
} from "./state-storage";
import {
  syncTestAccountId,
  syncTestDeviceId,
  syncTestEnvelope,
} from "./test-fixtures";

const originalIndexedDb = globalThis.indexedDB;

afterEach(() => {
  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    value: originalIndexedDb,
  });
});

async function state(): Promise<WorkflowSyncAccountState> {
  const generated = await generateWorkflowSyncKey(() =>
    new Uint8Array(32).fill(7),
  );
  if (!generated.ok) throw new Error(generated.error);
  return {
    schemaVersion: 1,
    accountId: syncTestAccountId,
    deviceId: syncTestDeviceId,
    keyVersion: 1,
    key: generated.value.key,
    cursor: null,
    enabledAt: 1_000,
    lastSyncedAt: null,
    resources: [],
    pending: [],
  };
}

describe("workflow sync key state storage", () => {
  it("accepts only account-bound non-extractable keys and exact metadata", async () => {
    const value = await state();
    expect(isWorkflowSyncAccountState(value)).toBe(true);
    expect(
      isWorkflowSyncAccountState({ ...value, recoveryCode: "secret" }),
    ).toBe(false);
    expect(
      isWorkflowSyncAccountState({
        ...value,
        pending: [
          {
            requestId: "00000000-0000-4000-8000-000000000010",
            operation: "put",
            preconditionEtag: null,
            item: syncTestEnvelope({
              deviceId: "00000000-0000-4000-8000-000000000099",
            }),
          },
        ],
      }),
    ).toBe(false);
  });

  it("stores CryptoKey state in isolated IndexedDB without a memory fallback", async () => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: new IDBFactory(),
    });
    const store = await createWorkflowSyncStateStore();
    expect(store).not.toBeNull();
    const value = await state();
    expect(await store!.writeState(value)).toBe(true);
    const restored = await store!.readState(syncTestAccountId);
    expect(restored?.key.extractable).toBe(false);
    expect(restored?.key.usages).toEqual(["encrypt", "decrypt"]);
    await store!.removeState(syncTestAccountId);
    expect(await store!.readState(syncTestAccountId)).toBeNull();
    store!.close();

    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(workflowSyncDatabaseName);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  });

  it("returns unavailable when durable browser key storage is blocked", async () => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: undefined,
    });
    await expect(createWorkflowSyncStateStore()).resolves.toBeNull();
    const memory = new MemoryWorkflowSyncStateStore();
    expect(await memory.writeState(await state())).toBe(true);
  });
});
