import { NextResponse } from "next/server";

import { isUuid, proContractSchemaVersion } from "@/lib/pro/contracts";
import { readWorkflowSyncAccountId } from "@/lib/workflow-sync/http";
import { getWorkflowSyncRuntime } from "@/lib/workflow-sync/runtime";
import {
  listWorkflowSyncRecords,
  type WorkflowSyncListServiceResult,
} from "@/lib/workflow-sync/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function statusFor(result: WorkflowSyncListServiceResult) {
  if (result.ok) return 200;
  if (result.error === "UNAUTHENTICATED") return 401;
  if (result.error === "ENTITLEMENT_REQUIRED") return 403;
  if (result.error === "INVALID_REQUEST") return 400;
  return 503;
}

function respond(result: WorkflowSyncListServiceResult) {
  const body = result.ok
    ? result.response
    : {
        schemaVersion: proContractSchemaVersion,
        ok: false as const,
        error: result.error,
        requestId: result.requestId,
      };
  return NextResponse.json(body, {
    status: statusFor(result),
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Request-ID": result.requestId,
    },
  });
}

export async function GET(request: Request) {
  const requestId = crypto.randomUUID();
  const sync = getWorkflowSyncRuntime();
  if (!sync) {
    return respond({ ok: false, error: "UNAVAILABLE", requestId });
  }
  try {
    const accountId = await readWorkflowSyncAccountId(
      sync.auth,
      request.headers,
    );
    if (!accountId) {
      return respond({ ok: false, error: "UNAUTHENTICATED", requestId });
    }
    const url = new URL(request.url);
    const cursorValues = url.searchParams.getAll("cursor");
    const limitValues = url.searchParams.getAll("limit");
    if (
      [...url.searchParams.keys()].some(
        (key) => !["cursor", "limit"].includes(key),
      ) ||
      cursorValues.length > 1 ||
      limitValues.length > 1
    ) {
      return respond({ ok: false, error: "INVALID_REQUEST", requestId });
    }
    const cursor = cursorValues[0] ?? null;
    const limitValue = limitValues[0];
    const limit =
      limitValue === undefined || !/^(?:[1-9]|[1-4][0-9]|50)$/u.test(limitValue)
        ? undefined
        : Number(limitValue);
    if (limitValue !== undefined && limit === undefined) {
      return respond({ ok: false, error: "INVALID_REQUEST", requestId });
    }
    const entitlement = await sync.readEntitlement(accountId, Date.now());
    if (!entitlement || !isUuid(entitlement.accountId)) {
      return respond({ ok: false, error: "UNAVAILABLE", requestId });
    }
    return respond(
      await listWorkflowSyncRecords({
        accountId,
        requestId,
        entitlement,
        repository: sync.repository,
        cursorSecret: sync.cursorSecret,
        cursor,
        ...(limit === undefined ? {} : { limit }),
      }),
    );
  } catch {
    return respond({ ok: false, error: "UNAVAILABLE", requestId });
  }
}
