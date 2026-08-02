import { NextResponse } from "next/server";

import {
  isEncryptedWorkflowSyncEnvelope,
  proContractSchemaVersion,
  isWorkflowSyncTombstone,
  type ProApiErrorCode,
} from "@/lib/pro/contracts";
import {
  hasTrustedWorkflowSyncOrigin,
  readWorkflowSyncAccountId,
  readWorkflowSyncIdempotencyKey,
  readWorkflowSyncJsonBody,
} from "@/lib/workflow-sync/http";
import { getWorkflowSyncRuntime } from "@/lib/workflow-sync/runtime";
import {
  deleteWorkflowSyncRecord,
  parseWorkflowSyncPrecondition,
  putWorkflowSyncRecord,
  type WorkflowSyncWriteServiceResult,
} from "@/lib/workflow-sync/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function statusFor(error: ProApiErrorCode) {
  if (error === "UNAUTHENTICATED") return 401;
  if (error === "ENTITLEMENT_REQUIRED") return 403;
  if (error === "PRECONDITION_REQUIRED") return 428;
  if (error === "SYNC_CONFLICT") return 412;
  if (error === "QUOTA_EXCEEDED") return 413;
  if (error === "RATE_LIMITED") return 429;
  if (error === "INVALID_REQUEST") return 400;
  return 503;
}

function respond(result: WorkflowSyncWriteServiceResult) {
  const headers: Record<string, string> = {
    "Cache-Control": "private, no-store, max-age=0",
    "X-Request-ID": result.requestId,
  };
  if (result.ok || result.currentEtag) {
    headers.ETag = result.ok ? result.etag : result.currentEtag!;
  }
  if (!result.ok && result.retryAfterSeconds) {
    headers["Retry-After"] = String(result.retryAfterSeconds);
  }
  if (result.ok && result.replayed) headers["Idempotency-Replayed"] = "true";
  return result.ok
    ? new NextResponse(null, { status: result.status, headers })
    : NextResponse.json(
        {
          schemaVersion: proContractSchemaVersion,
          ok: false,
          error: result.error,
          requestId: result.requestId,
        },
        { status: statusFor(result.error), headers },
      );
}

async function write(
  request: Request,
  context: { params: Promise<{ resourceId: string }> },
  operation: "put" | "delete",
) {
  const fallbackRequestId = crypto.randomUUID();
  const sync = getWorkflowSyncRuntime();
  if (!sync) {
    return respond({
      ok: false,
      error: "UNAVAILABLE",
      requestId: fallbackRequestId,
    });
  }
  if (!hasTrustedWorkflowSyncOrigin(request, sync.authConfig)) {
    return respond({
      ok: false,
      error: "INVALID_REQUEST",
      requestId: fallbackRequestId,
    });
  }
  const requestId = readWorkflowSyncIdempotencyKey(request.headers);
  const precondition = parseWorkflowSyncPrecondition(
    request.headers.get("if-match"),
    request.headers.get("if-none-match"),
  );
  if (!requestId || precondition === "missing") {
    return respond({
      ok: false,
      error: "PRECONDITION_REQUIRED",
      requestId: requestId ?? fallbackRequestId,
    });
  }
  if (!precondition) {
    return respond({ ok: false, error: "INVALID_REQUEST", requestId });
  }
  try {
    const accountId = await readWorkflowSyncAccountId(
      sync.auth,
      request.headers,
    );
    if (!accountId) {
      return respond({ ok: false, error: "UNAUTHENTICATED", requestId });
    }
    const { resourceId } = await context.params;
    const body = await readWorkflowSyncJsonBody(request);
    const keyVersionHeader = request.headers.get("x-workflow-sync-key-version");
    const clientKeyVersion =
      keyVersionHeader &&
      /^(?:[1-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])$/u.test(
        keyVersionHeader,
      )
        ? Number(keyVersionHeader)
        : null;
    if (clientKeyVersion === null) {
      return respond({ ok: false, error: "INVALID_REQUEST", requestId });
    }
    const entitlement = await sync.readEntitlement(accountId, Date.now());
    if (!entitlement) {
      return respond({ ok: false, error: "UNAVAILABLE", requestId });
    }
    const common = {
      accountId,
      requestId,
      entitlement,
      repository: sync.repository,
      operationSecret: sync.operationSecret,
      resourceId,
      precondition,
      clientKeyVersion,
      expectedKeyVersion: await sync.readSyncKeyVersion(accountId),
    };
    if (operation === "put") {
      return respond(
        isEncryptedWorkflowSyncEnvelope(body)
          ? await putWorkflowSyncRecord({ ...common, item: body })
          : { ok: false, error: "INVALID_REQUEST", requestId },
      );
    }
    return respond(
      isWorkflowSyncTombstone(body)
        ? await deleteWorkflowSyncRecord({ ...common, item: body })
        : { ok: false, error: "INVALID_REQUEST", requestId },
    );
  } catch {
    return respond({ ok: false, error: "UNAVAILABLE", requestId });
  }
}

export function PUT(
  request: Request,
  context: { params: Promise<{ resourceId: string }> },
) {
  return write(request, context, "put");
}

export function DELETE(
  request: Request,
  context: { params: Promise<{ resourceId: string }> },
) {
  return write(request, context, "delete");
}
