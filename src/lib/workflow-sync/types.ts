import type { WorkflowSyncItem, WorkflowSyncRecord } from "@/lib/pro/contracts";

export type WorkflowSyncOperation = "put" | "delete";

export type WorkflowSyncPrecondition =
  { kind: "create" } | { kind: "match"; etag: string };

export interface StoredWorkflowSyncRecord extends WorkflowSyncRecord {
  sequence: number;
}

export interface WorkflowSyncListPage {
  records: StoredWorkflowSyncRecord[];
  highWatermark: number;
}

export interface WorkflowSyncWriteInput {
  accountId: string;
  clientKeyVersion: number;
  resourceId: string;
  operation: WorkflowSyncOperation;
  item: WorkflowSyncItem;
  precondition: WorkflowSyncPrecondition;
  idempotencyKey: string;
  requestHash: string;
  ciphertextBytes: number;
  maximumRecords: number;
  maximumAccountBytes: number;
  maximumWritesPerHour: number;
  quotaExemptResourceId: string;
  now: number;
}

export type WorkflowSyncWriteResult =
  | {
      status: "created" | "updated" | "replayed";
      httpStatus: 201 | 204;
      etag: string;
    }
  | { status: "conflict"; currentEtag: string | null }
  | { status: "quota_exceeded" }
  | { status: "rate_limited"; retryAfterSeconds: number }
  | { status: "invalid_key_version" }
  | { status: "invalid_idempotency" };

export interface WorkflowSyncRepository {
  listRecords(input: {
    accountId: string;
    afterSequence: number;
    limit: number;
    now: number;
  }): Promise<WorkflowSyncListPage>;
  writeRecord(input: WorkflowSyncWriteInput): Promise<WorkflowSyncWriteResult>;
}
