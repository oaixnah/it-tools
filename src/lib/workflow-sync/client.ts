import {
  isProApiError,
  isStrongWorkflowEtag,
  isUuid,
  isWorkflowSyncListResponse,
  type EncryptedWorkflowSyncEnvelope,
  type ProApiErrorCode,
  type WorkflowSyncListResponse,
  type WorkflowSyncTombstone,
} from "@/lib/pro/contracts";

export type WorkflowSyncClientError = {
  ok: false;
  error: ProApiErrorCode | "INVALID_RESPONSE" | "OFFLINE";
  requestId: string | null;
  retryAfterSeconds?: number;
  currentEtag?: string;
};

export type WorkflowSyncClientWriteResult =
  | {
      ok: true;
      status: 201 | 204;
      etag: string;
      replayed: boolean;
    }
  | WorkflowSyncClientError;

export type WorkflowSyncClientListResult =
  { ok: true; value: WorkflowSyncListResponse } | WorkflowSyncClientError;

type Fetcher = typeof fetch;

async function parseError(
  response: Response,
): Promise<WorkflowSyncClientError> {
  let value: unknown = null;
  try {
    value = await response.json();
  } catch {
    // A malformed server response remains closed to the caller.
  }
  if (!isProApiError(value)) {
    return { ok: false, error: "INVALID_RESPONSE", requestId: null };
  }
  const retryAfter = Number(response.headers.get("retry-after"));
  const currentEtag = response.headers.get("etag");
  return {
    ok: false,
    error: value.error,
    requestId: value.requestId,
    ...(Number.isSafeInteger(retryAfter) && retryAfter > 0
      ? { retryAfterSeconds: retryAfter }
      : {}),
    ...(isStrongWorkflowEtag(currentEtag) ? { currentEtag } : {}),
  };
}

export async function listWorkflowSync(
  options: {
    cursor?: string | null;
    limit?: number;
    signal?: AbortSignal;
    fetcher?: Fetcher;
  } = {},
): Promise<WorkflowSyncClientListResult> {
  const query = new URLSearchParams();
  if (options.cursor) query.set("cursor", options.cursor);
  if (options.limit !== undefined) query.set("limit", String(options.limit));
  try {
    const response = await (options.fetcher ?? fetch)(
      `/api/sync/workflows${query.size ? `?${query}` : ""}`,
      {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        signal: options.signal,
      },
    );
    if (!response.ok) return parseError(response);
    const value: unknown = await response.json();
    return isWorkflowSyncListResponse(value)
      ? { ok: true, value }
      : { ok: false, error: "INVALID_RESPONSE", requestId: null };
  } catch {
    return { ok: false, error: "OFFLINE", requestId: null };
  }
}

async function writeWorkflowSync(
  item: EncryptedWorkflowSyncEnvelope | WorkflowSyncTombstone,
  options: {
    etag?: string;
    keyVersion: number;
    requestId?: string;
    signal?: AbortSignal;
    fetcher?: Fetcher;
  },
): Promise<WorkflowSyncClientWriteResult> {
  const requestId = options.requestId ?? crypto.randomUUID();
  if (!isUuid(requestId)) {
    return { ok: false, error: "INVALID_REQUEST", requestId: null };
  }
  const headers = new Headers({
    "Content-Type": "application/json",
    "Idempotency-Key": requestId,
    "X-Workflow-Sync-Key-Version": String(options.keyVersion),
  });
  if (
    !Number.isSafeInteger(options.keyVersion) ||
    options.keyVersion < 1 ||
    options.keyVersion > 255 ||
    (item.kind === "encrypted-workflow" &&
      item.keyVersion !== options.keyVersion)
  ) {
    return { ok: false, error: "INVALID_REQUEST", requestId };
  }
  if (item.kind === "workflow-tombstone" || options.etag) {
    if (!isStrongWorkflowEtag(options.etag)) {
      return { ok: false, error: "INVALID_REQUEST", requestId };
    }
    headers.set("If-Match", options.etag);
  } else {
    headers.set("If-None-Match", "*");
  }
  try {
    const response = await (options.fetcher ?? fetch)(
      `/api/sync/workflows/${encodeURIComponent(item.resourceId)}`,
      {
        method: item.kind === "workflow-tombstone" ? "DELETE" : "PUT",
        credentials: "same-origin",
        cache: "no-store",
        headers,
        body: JSON.stringify(item),
        signal: options.signal,
      },
    );
    if (!response.ok) return parseError(response);
    const etag = response.headers.get("etag");
    return isStrongWorkflowEtag(etag) &&
      (response.status === 201 || response.status === 204)
      ? {
          ok: true,
          status: response.status,
          etag,
          replayed: response.headers.get("idempotency-replayed") === "true",
        }
      : { ok: false, error: "INVALID_RESPONSE", requestId };
  } catch {
    return { ok: false, error: "OFFLINE", requestId };
  }
}

export function putEncryptedWorkflowSync(
  item: EncryptedWorkflowSyncEnvelope,
  options: {
    etag?: string;
    keyVersion?: number;
    requestId?: string;
    signal?: AbortSignal;
    fetcher?: Fetcher;
  } = {},
) {
  return writeWorkflowSync(item, {
    ...options,
    keyVersion: options.keyVersion ?? item.keyVersion,
  });
}

export function deleteEncryptedWorkflowSync(
  item: WorkflowSyncTombstone,
  options: {
    etag: string;
    keyVersion: number;
    requestId?: string;
    signal?: AbortSignal;
    fetcher?: Fetcher;
  },
) {
  return writeWorkflowSync(item, options);
}
