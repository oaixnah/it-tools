import {
  decryptSavedWorkflowFromSync,
  encryptSavedWorkflowForSync,
  generateWorkflowSyncKey,
  importWorkflowSyncRecoveryCode,
  type GeneratedWorkflowSyncKey,
} from "@/lib/pro/workflow-sync-crypto";
import {
  createWorkflowSyncVerificationWorkflow,
  getWorkflowSyncVerificationResourceId,
  isWorkflowSyncVerificationWorkflow,
} from "@/lib/pro/workflow-sync-verification";
import type { EncryptedWorkflowSyncEnvelope } from "@/lib/pro/contracts";
import { listWorkflowSync, putEncryptedWorkflowSync } from "./client";
import {
  workflowSyncStateSchemaVersion,
  type WorkflowSyncAccountState,
  type WorkflowSyncStateStore,
} from "./state-storage";

export type WorkflowSyncEnrollmentError =
  | "INVALID_ACCOUNT"
  | "INVALID_RECOVERY_CODE"
  | "REMOTE_KEY_EXISTS"
  | "REMOTE_DATA_WITHOUT_KEY_CHECK"
  | "STORAGE_UNAVAILABLE"
  | "OFFLINE"
  | "UNAVAILABLE";

export type WorkflowSyncEnrollmentResult<T> =
  { ok: true; value: T } | { ok: false; error: WorkflowSyncEnrollmentError };

export interface WorkflowSyncRemoteEnrollment {
  marker: EncryptedWorkflowSyncEnvelope | null;
  hasRemoteData: boolean;
}

type Fetcher = typeof fetch;

function remoteError(error: string): WorkflowSyncEnrollmentError {
  return error === "OFFLINE" ? "OFFLINE" : "UNAVAILABLE";
}

function initialState(input: {
  accountId: string;
  deviceId: string;
  key: CryptoKey;
  now: number;
  keyVersion: number;
}): WorkflowSyncAccountState {
  return {
    schemaVersion: workflowSyncStateSchemaVersion,
    accountId: input.accountId,
    deviceId: input.deviceId,
    keyVersion: input.keyVersion,
    key: input.key,
    cursor: null,
    enabledAt: input.now,
    lastSyncedAt: null,
    resources: [],
    pending: [],
  };
}

export async function discoverWorkflowSyncEnrollment(options: {
  accountId: string;
  fetcher?: Fetcher;
}): Promise<WorkflowSyncEnrollmentResult<WorkflowSyncRemoteEnrollment>> {
  const verificationId = getWorkflowSyncVerificationResourceId(
    options.accountId,
  );
  if (!verificationId) return { ok: false, error: "INVALID_ACCOUNT" };
  let cursor: string | null = null;
  let hasRemoteData = false;
  for (let page = 0; page < 3; page += 1) {
    const result = await listWorkflowSync({
      cursor,
      limit: 50,
      fetcher: options.fetcher,
    });
    if (!result.ok) return { ok: false, error: remoteError(result.error) };
    for (const record of result.value.records) {
      if (
        record.item.resourceId === verificationId &&
        record.item.kind === "encrypted-workflow"
      ) {
        return {
          ok: true,
          value: { marker: record.item, hasRemoteData: true },
        };
      }
      hasRemoteData = true;
    }
    if (result.value.records.length < 50) {
      return { ok: true, value: { marker: null, hasRemoteData } };
    }
    cursor = result.value.cursor;
  }
  return { ok: false, error: "UNAVAILABLE" };
}

export function beginWorkflowSyncEnrollment() {
  return generateWorkflowSyncKey();
}

export async function completeWorkflowSyncEnrollment(input: {
  accountId: string;
  generated: GeneratedWorkflowSyncKey;
  keyVersion: number;
  confirmation: string;
  stateStore: WorkflowSyncStateStore;
  deviceId?: string;
  requestId?: string;
  fetcher?: Fetcher;
  now?: number;
}): Promise<WorkflowSyncEnrollmentResult<WorkflowSyncAccountState>> {
  const now = input.now ?? Date.now();
  const deviceId = input.deviceId ?? crypto.randomUUID();
  if (
    input.confirmation !== input.generated.recoveryCode ||
    !Number.isSafeInteger(input.keyVersion) ||
    input.keyVersion < 1 ||
    input.keyVersion > 255 ||
    !getWorkflowSyncVerificationResourceId(input.accountId)
  ) {
    return { ok: false, error: "INVALID_RECOVERY_CODE" };
  }
  const verification = createWorkflowSyncVerificationWorkflow(
    input.accountId,
    now,
  );
  if (!verification) return { ok: false, error: "INVALID_ACCOUNT" };
  const encrypted = await encryptSavedWorkflowForSync(verification, {
    ownerId: input.accountId,
    deviceId,
    key: input.generated.key,
    updatedAt: now,
    keyVersion: input.keyVersion,
  });
  if (!encrypted.ok) return { ok: false, error: "UNAVAILABLE" };
  const uploaded = await putEncryptedWorkflowSync(encrypted.value, {
    keyVersion: input.keyVersion,
    requestId: input.requestId,
    fetcher: input.fetcher,
  });
  if (!uploaded.ok) {
    if (uploaded.error === "SYNC_CONFLICT") {
      return { ok: false, error: "REMOTE_KEY_EXISTS" };
    }
    return { ok: false, error: remoteError(uploaded.error) };
  }
  const state = initialState({
    accountId: input.accountId,
    deviceId,
    key: input.generated.key,
    now,
    keyVersion: input.keyVersion,
  });
  return (await input.stateStore.writeState(state))
    ? { ok: true, value: state }
    : { ok: false, error: "STORAGE_UNAVAILABLE" };
}

export async function recoverWorkflowSyncEnrollment(input: {
  accountId: string;
  recoveryCode: string;
  marker: EncryptedWorkflowSyncEnvelope;
  stateStore: WorkflowSyncStateStore;
  deviceId?: string;
  now?: number;
}): Promise<WorkflowSyncEnrollmentResult<WorkflowSyncAccountState>> {
  const now = input.now ?? Date.now();
  const deviceId = input.deviceId ?? crypto.randomUUID();
  const expectedId = getWorkflowSyncVerificationResourceId(input.accountId);
  if (!expectedId || input.marker.resourceId !== expectedId) {
    return { ok: false, error: "INVALID_ACCOUNT" };
  }
  const imported = await importWorkflowSyncRecoveryCode(input.recoveryCode);
  if (!imported.ok) return { ok: false, error: "INVALID_RECOVERY_CODE" };
  const decrypted = await decryptSavedWorkflowFromSync(
    input.marker,
    imported.value,
  );
  if (
    !decrypted.ok ||
    !isWorkflowSyncVerificationWorkflow(decrypted.value, input.accountId)
  ) {
    return { ok: false, error: "INVALID_RECOVERY_CODE" };
  }
  const state = initialState({
    accountId: input.accountId,
    deviceId,
    key: imported.value,
    now,
    keyVersion: input.marker.keyVersion,
  });
  return (await input.stateStore.writeState(state))
    ? { ok: true, value: state }
    : { ok: false, error: "STORAGE_UNAVAILABLE" };
}
