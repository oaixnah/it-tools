import { createHmac, timingSafeEqual } from "node:crypto";

import {
  getWorkflowSyncAccess,
  isEncryptedWorkflowSyncEnvelope,
  isStrongWorkflowEtag,
  isUuid,
  isWorkflowSyncTombstone,
  proContractSchemaVersion,
  workflowSyncMaximumAccountBytes,
  workflowSyncMaximumRecords,
  workflowSyncMaximumWritesPerHour,
  type EncryptedWorkflowSyncEnvelope,
  type ProApiErrorCode,
  type ProEntitlementSnapshot,
  type WorkflowSyncListResponse,
  type WorkflowSyncTombstone,
} from "@/lib/pro/contracts";
import type { WorkflowSyncPrecondition, WorkflowSyncRepository } from "./types";
import { getWorkflowSyncVerificationResourceId } from "@/lib/pro/workflow-sync-verification";

export const workflowSyncRequestMaximumBytes = 40 * 1_024;
export const workflowSyncListMaximumLimit = 50;
const workflowSyncMaximumFutureSkewMs = 5 * 60 * 1_000;

export interface WorkflowSyncServiceError {
  ok: false;
  error: ProApiErrorCode;
  requestId: string;
  retryAfterSeconds?: number;
  currentEtag?: string;
}

export type WorkflowSyncWriteServiceResult =
  | {
      ok: true;
      requestId: string;
      status: 201 | 204;
      etag: string;
      replayed: boolean;
    }
  | WorkflowSyncServiceError;

export type WorkflowSyncListServiceResult =
  | {
      ok: true;
      requestId: string;
      response: WorkflowSyncListResponse;
    }
  | WorkflowSyncServiceError;

function canonicalEnvelope(value: EncryptedWorkflowSyncEnvelope) {
  return {
    schemaVersion: value.schemaVersion,
    kind: value.kind,
    resourceId: value.resourceId,
    ownerId: value.ownerId,
    keyVersion: value.keyVersion,
    contentVersion: value.contentVersion,
    algorithm: value.algorithm,
    iv: value.iv,
    ciphertext: value.ciphertext,
    updatedAt: value.updatedAt,
    deviceId: value.deviceId,
  };
}

function canonicalTombstone(value: WorkflowSyncTombstone) {
  return {
    schemaVersion: value.schemaVersion,
    kind: value.kind,
    resourceId: value.resourceId,
    ownerId: value.ownerId,
    deletedAt: value.deletedAt,
    deviceId: value.deviceId,
  };
}

function hmac(secret: string, purpose: string, value: string) {
  return createHmac("sha256", secret)
    .update(`it-tools:${purpose}:v1\0`, "utf8")
    .update(value, "utf8")
    .digest();
}

export function countBase64UrlBytes(value: string) {
  return Math.floor((value.length * 3) / 4);
}

export function createWorkflowSyncRequestHash(
  secret: string,
  input: {
    operation: "put" | "delete";
    precondition: WorkflowSyncPrecondition;
    item: EncryptedWorkflowSyncEnvelope | WorkflowSyncTombstone;
  },
) {
  const item =
    input.item.kind === "encrypted-workflow"
      ? canonicalEnvelope(input.item)
      : canonicalTombstone(input.item);
  return hmac(
    secret,
    "operation",
    JSON.stringify({
      operation: input.operation,
      precondition: input.precondition,
      item,
    }),
  ).toString("hex");
}

export function encodeWorkflowSyncCursor(
  secret: string,
  accountId: string,
  sequence: number,
) {
  if (!isUuid(accountId) || !Number.isSafeInteger(sequence) || sequence < 0) {
    return null;
  }
  const sequenceBytes = Buffer.alloc(8);
  sequenceBytes.writeBigUInt64BE(BigInt(sequence));
  const signature = hmac(secret, "cursor", `${accountId}:${sequence}`).subarray(
    0,
    16,
  );
  return Buffer.concat([sequenceBytes, signature]).toString("base64url");
}

export function decodeWorkflowSyncCursor(
  secret: string,
  accountId: string,
  cursor: string,
) {
  if (!isUuid(accountId) || !/^[A-Za-z0-9_-]{32}$/u.test(cursor)) return null;
  let bytes: Buffer;
  try {
    bytes = Buffer.from(cursor, "base64url");
  } catch {
    return null;
  }
  if (bytes.byteLength !== 24) return null;
  const sequenceValue = bytes.readBigUInt64BE(0);
  if (sequenceValue > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  const sequence = Number(sequenceValue);
  const expected = hmac(secret, "cursor", `${accountId}:${sequence}`).subarray(
    0,
    16,
  );
  return timingSafeEqual(bytes.subarray(8), expected) ? sequence : null;
}

export function parseWorkflowSyncPrecondition(
  ifMatch: string | null,
  ifNoneMatch: string | null,
): WorkflowSyncPrecondition | "missing" | null {
  if (!ifMatch && !ifNoneMatch) return "missing";
  if (ifMatch && ifNoneMatch) return null;
  if (ifNoneMatch) return ifNoneMatch === "*" ? { kind: "create" } : null;
  return isStrongWorkflowEtag(ifMatch)
    ? { kind: "match", etag: ifMatch }
    : null;
}

function accessError(
  entitlement: ProEntitlementSnapshot,
  accountId: string,
  requestId: string,
  write: boolean,
  now: number,
): WorkflowSyncServiceError | null {
  const access = getWorkflowSyncAccess(entitlement, now);
  return entitlement.accountId === accountId &&
    access.read &&
    (!write || access.write)
    ? null
    : { ok: false, error: "ENTITLEMENT_REQUIRED", requestId };
}

export async function listWorkflowSyncRecords(input: {
  accountId: string;
  requestId: string;
  entitlement: ProEntitlementSnapshot;
  repository: WorkflowSyncRepository;
  cursorSecret: string;
  cursor: string | null;
  limit?: number;
  now?: number;
}): Promise<WorkflowSyncListServiceResult> {
  const now = input.now ?? Date.now();
  if (!isUuid(input.accountId) || !isUuid(input.requestId)) {
    return { ok: false, error: "INVALID_REQUEST", requestId: input.requestId };
  }
  const denied = accessError(
    input.entitlement,
    input.accountId,
    input.requestId,
    false,
    now,
  );
  if (denied) return denied;
  const limit = input.limit ?? workflowSyncListMaximumLimit;
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > workflowSyncListMaximumLimit
  ) {
    return { ok: false, error: "INVALID_REQUEST", requestId: input.requestId };
  }
  const afterSequence = input.cursor
    ? decodeWorkflowSyncCursor(
        input.cursorSecret,
        input.accountId,
        input.cursor,
      )
    : 0;
  if (afterSequence === null) {
    return { ok: false, error: "INVALID_REQUEST", requestId: input.requestId };
  }
  try {
    const page = await input.repository.listRecords({
      accountId: input.accountId,
      afterSequence,
      limit,
      now,
    });
    const sequence =
      page.records.at(-1)?.sequence ??
      Math.max(afterSequence, page.highWatermark);
    const cursor = encodeWorkflowSyncCursor(
      input.cursorSecret,
      input.accountId,
      sequence,
    );
    if (!cursor) throw new Error("INVALID_CURSOR");
    return {
      ok: true,
      requestId: input.requestId,
      response: {
        schemaVersion: proContractSchemaVersion,
        records: page.records.map(
          ({ sequence: _sequence, ...record }) => record,
        ),
        cursor,
        serverTime: now,
      },
    };
  } catch {
    return { ok: false, error: "UNAVAILABLE", requestId: input.requestId };
  }
}

async function writeWorkflowSyncRecord(input: {
  accountId: string;
  requestId: string;
  entitlement: ProEntitlementSnapshot;
  repository: WorkflowSyncRepository;
  operationSecret: string;
  operation: "put" | "delete";
  resourceId: string;
  item: EncryptedWorkflowSyncEnvelope | WorkflowSyncTombstone;
  precondition: WorkflowSyncPrecondition;
  clientKeyVersion: number;
  expectedKeyVersion: number;
  now?: number;
}): Promise<WorkflowSyncWriteServiceResult> {
  const now = input.now ?? Date.now();
  if (
    !isUuid(input.accountId) ||
    !isUuid(input.requestId) ||
    !isUuid(input.resourceId) ||
    input.resourceId !== input.item.resourceId ||
    input.accountId !== input.item.ownerId ||
    !Number.isSafeInteger(input.clientKeyVersion) ||
    input.clientKeyVersion < 1 ||
    input.clientKeyVersion > 255 ||
    input.clientKeyVersion !== input.expectedKeyVersion ||
    (input.operation === "put" &&
      (!isEncryptedWorkflowSyncEnvelope(input.item) ||
        input.item.keyVersion !== input.clientKeyVersion ||
        input.item.updatedAt > now + workflowSyncMaximumFutureSkewMs)) ||
    (input.operation === "delete" &&
      (!isWorkflowSyncTombstone(input.item) ||
        input.item.deletedAt > now + workflowSyncMaximumFutureSkewMs)) ||
    (input.operation === "delete" && input.precondition.kind !== "match")
  ) {
    return { ok: false, error: "INVALID_REQUEST", requestId: input.requestId };
  }
  const denied = accessError(
    input.entitlement,
    input.accountId,
    input.requestId,
    true,
    now,
  );
  if (denied) return denied;
  try {
    const quotaExemptResourceId = getWorkflowSyncVerificationResourceId(
      input.accountId,
    );
    if (!quotaExemptResourceId) {
      return {
        ok: false,
        error: "INVALID_REQUEST",
        requestId: input.requestId,
      };
    }
    const result = await input.repository.writeRecord({
      accountId: input.accountId,
      clientKeyVersion: input.clientKeyVersion,
      resourceId: input.resourceId,
      operation: input.operation,
      item: input.item,
      precondition: input.precondition,
      idempotencyKey: input.requestId,
      requestHash: createWorkflowSyncRequestHash(input.operationSecret, input),
      ciphertextBytes:
        input.item.kind === "encrypted-workflow"
          ? countBase64UrlBytes(input.item.ciphertext)
          : 0,
      maximumRecords: workflowSyncMaximumRecords,
      maximumAccountBytes: workflowSyncMaximumAccountBytes,
      maximumWritesPerHour: workflowSyncMaximumWritesPerHour,
      quotaExemptResourceId,
      now,
    });
    if (
      result.status === "created" ||
      result.status === "updated" ||
      result.status === "replayed"
    ) {
      return {
        ok: true,
        requestId: input.requestId,
        status: result.httpStatus,
        etag: result.etag,
        replayed: result.status === "replayed",
      };
    }
    if (result.status === "conflict") {
      return {
        ok: false,
        error: "SYNC_CONFLICT",
        requestId: input.requestId,
        ...(result.currentEtag ? { currentEtag: result.currentEtag } : {}),
      };
    }
    if (result.status === "quota_exceeded") {
      return { ok: false, error: "QUOTA_EXCEEDED", requestId: input.requestId };
    }
    if (result.status === "rate_limited") {
      return {
        ok: false,
        error: "RATE_LIMITED",
        requestId: input.requestId,
        retryAfterSeconds: result.retryAfterSeconds,
      };
    }
    return { ok: false, error: "INVALID_REQUEST", requestId: input.requestId };
  } catch {
    return { ok: false, error: "UNAVAILABLE", requestId: input.requestId };
  }
}

export function putWorkflowSyncRecord(
  input: Omit<Parameters<typeof writeWorkflowSyncRecord>[0], "operation">,
) {
  return writeWorkflowSyncRecord({ ...input, operation: "put" });
}

export function deleteWorkflowSyncRecord(
  input: Omit<Parameters<typeof writeWorkflowSyncRecord>[0], "operation">,
) {
  return writeWorkflowSyncRecord({ ...input, operation: "delete" });
}
