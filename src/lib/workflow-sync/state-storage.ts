import {
  isStrongWorkflowEtag,
  isUuid,
  isWorkflowSyncItem,
  type WorkflowSyncItem,
} from "@/lib/pro/contracts";
import { isWorkflowSyncCryptoKey } from "@/lib/pro/workflow-sync-crypto";

export const workflowSyncStateSchemaVersion = 1 as const;
export const workflowSyncDatabaseName = "it-tools-workflow-sync";
export const workflowSyncDatabaseVersion = 1;
const stateStoreName = "account-state";

export interface WorkflowSyncResourceState {
  resourceId: string;
  etag: string;
  remoteKind: WorkflowSyncItem["kind"];
  localUpdatedAt: number | null;
}

export interface WorkflowSyncPendingOperation {
  requestId: string;
  operation: "put" | "delete";
  preconditionEtag: string | null;
  item: WorkflowSyncItem;
}

export interface WorkflowSyncAccountState {
  schemaVersion: typeof workflowSyncStateSchemaVersion;
  accountId: string;
  deviceId: string;
  keyVersion: number;
  key: CryptoKey;
  cursor: string | null;
  enabledAt: number;
  lastSyncedAt: number | null;
  resources: WorkflowSyncResourceState[];
  pending: WorkflowSyncPendingOperation[];
}

export interface WorkflowSyncStateStore {
  readState(accountId: string): Promise<WorkflowSyncAccountState | null>;
  writeState(state: WorkflowSyncAccountState): Promise<boolean>;
  removeState(accountId: string): Promise<void>;
  close(): void;
}

function exactKeys(value: object, keys: readonly string[]) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return (
    actual.length === expected.length &&
    actual.every((key, index) => key === expected[index])
  );
}

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function timestamp(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

function keyVersion(value: unknown): value is number {
  return (
    Number.isSafeInteger(value) && Number(value) >= 1 && Number(value) <= 255
  );
}

function isCursor(value: unknown) {
  return (
    value === null ||
    (typeof value === "string" && /^[A-Za-z0-9_-]{32}$/u.test(value))
  );
}

export function isWorkflowSyncResourceState(
  value: unknown,
): value is WorkflowSyncResourceState {
  return (
    record(value) &&
    exactKeys(value, ["resourceId", "etag", "remoteKind", "localUpdatedAt"]) &&
    isUuid(value.resourceId) &&
    isStrongWorkflowEtag(value.etag) &&
    ["encrypted-workflow", "workflow-tombstone"].includes(
      String(value.remoteKind),
    ) &&
    (value.localUpdatedAt === null || timestamp(value.localUpdatedAt))
  );
}

export function isWorkflowSyncPendingOperation(
  value: unknown,
): value is WorkflowSyncPendingOperation {
  if (
    !record(value) ||
    !exactKeys(value, ["requestId", "operation", "preconditionEtag", "item"]) ||
    !isUuid(value.requestId) ||
    !["put", "delete"].includes(String(value.operation)) ||
    (value.preconditionEtag !== null &&
      !isStrongWorkflowEtag(value.preconditionEtag)) ||
    !isWorkflowSyncItem(value.item)
  ) {
    return false;
  }
  return (
    (value.operation === "put" && value.item.kind === "encrypted-workflow") ||
    (value.operation === "delete" &&
      value.item.kind === "workflow-tombstone" &&
      value.preconditionEtag !== null)
  );
}

export function isWorkflowSyncAccountState(
  value: unknown,
): value is WorkflowSyncAccountState {
  if (
    !record(value) ||
    !exactKeys(value, [
      "schemaVersion",
      "accountId",
      "deviceId",
      "keyVersion",
      "key",
      "cursor",
      "enabledAt",
      "lastSyncedAt",
      "resources",
      "pending",
    ]) ||
    value.schemaVersion !== workflowSyncStateSchemaVersion ||
    !isUuid(value.accountId) ||
    !isUuid(value.deviceId) ||
    !keyVersion(value.keyVersion) ||
    !isWorkflowSyncCryptoKey(value.key as CryptoKey) ||
    !isCursor(value.cursor) ||
    !timestamp(value.enabledAt) ||
    (value.lastSyncedAt !== null && !timestamp(value.lastSyncedAt)) ||
    !Array.isArray(value.resources) ||
    value.resources.length > 512 ||
    !value.resources.every(isWorkflowSyncResourceState) ||
    !Array.isArray(value.pending) ||
    value.pending.length > 51 ||
    !value.pending.every(isWorkflowSyncPendingOperation)
  ) {
    return false;
  }
  const resourceIds = value.resources.map(({ resourceId }) => resourceId);
  const pendingIds = value.pending.map(({ item }) => item.resourceId);
  return (
    new Set(resourceIds).size === resourceIds.length &&
    new Set(pendingIds).size === pendingIds.length &&
    value.pending.every(
      ({ item }) =>
        item.ownerId === value.accountId && item.deviceId === value.deviceId,
    )
  );
}

export class MemoryWorkflowSyncStateStore implements WorkflowSyncStateStore {
  private readonly states = new Map<string, WorkflowSyncAccountState>();

  async readState(accountId: string) {
    const value = this.states.get(accountId);
    return value && isWorkflowSyncAccountState(value) ? value : null;
  }

  async writeState(state: WorkflowSyncAccountState) {
    if (!isWorkflowSyncAccountState(state)) return false;
    this.states.set(state.accountId, state);
    return true;
  }

  async removeState(accountId: string) {
    this.states.delete(accountId);
  }

  close() {}
}

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Workflow sync IndexedDB failed."));
  });
}

function transactionDone(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(
        transaction.error ?? new Error("Workflow sync transaction failed."),
      );
    transaction.onabort = () =>
      reject(
        transaction.error ?? new Error("Workflow sync transaction aborted."),
      );
  });
}

class IndexedDbWorkflowSyncStateStore implements WorkflowSyncStateStore {
  constructor(private readonly database: IDBDatabase) {}

  async readState(accountId: string) {
    if (!isUuid(accountId)) return null;
    const transaction = this.database.transaction(stateStoreName, "readonly");
    const value = await requestResult(
      transaction.objectStore(stateStoreName).get(accountId),
    );
    await transactionDone(transaction);
    return isWorkflowSyncAccountState(value) && value.accountId === accountId
      ? value
      : null;
  }

  async writeState(state: WorkflowSyncAccountState) {
    if (!isWorkflowSyncAccountState(state)) return false;
    const transaction = this.database.transaction(stateStoreName, "readwrite");
    transaction.objectStore(stateStoreName).put(state);
    await transactionDone(transaction);
    return true;
  }

  async removeState(accountId: string) {
    if (!isUuid(accountId)) return;
    const transaction = this.database.transaction(stateStoreName, "readwrite");
    transaction.objectStore(stateStoreName).delete(accountId);
    await transactionDone(transaction);
  }

  close() {
    this.database.close();
  }
}

async function openWorkflowSyncDatabase() {
  const request = indexedDB.open(
    workflowSyncDatabaseName,
    workflowSyncDatabaseVersion,
  );
  request.onupgradeneeded = () => {
    if (!request.result.objectStoreNames.contains(stateStoreName)) {
      request.result.createObjectStore(stateStoreName, {
        keyPath: "accountId",
      });
    }
  };
  return requestResult(request);
}

export async function createWorkflowSyncStateStore(): Promise<WorkflowSyncStateStore | null> {
  if (typeof indexedDB === "undefined") return null;
  try {
    return new IndexedDbWorkflowSyncStateStore(
      await openWorkflowSyncDatabase(),
    );
  } catch {
    return null;
  }
}

export async function removeLocalWorkflowSyncState(accountId: string) {
  const store = await createWorkflowSyncStateStore();
  if (!store) return false;
  try {
    await store.removeState(accountId);
    return true;
  } finally {
    store.close();
  }
}
