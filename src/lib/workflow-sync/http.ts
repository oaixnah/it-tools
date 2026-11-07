import { providerSessionToSnapshot } from "@/lib/auth/account-api";
import type { AuthServerConfig } from "@/lib/auth/config";
import { isActiveAccountSession } from "@/lib/pro/account-session";
import { isUuid } from "@/lib/pro/contracts";
import { workflowSyncRequestMaximumBytes } from "./service";

export async function readWorkflowSyncJsonBody(request: Request) {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0];
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (
    contentType !== "application/json" ||
    !Number.isSafeInteger(contentLength) ||
    contentLength < 0 ||
    contentLength > workflowSyncRequestMaximumBytes
  ) {
    return null;
  }
  const body = await request.text();
  if (
    new TextEncoder().encode(body).byteLength > workflowSyncRequestMaximumBytes
  ) {
    return null;
  }
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return null;
  }
}

export function hasTrustedWorkflowSyncOrigin(
  request: Request,
  config: AuthServerConfig,
) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(config.baseUrl).origin) return false;
  const fetchSite = request.headers.get("sec-fetch-site");
  return !fetchSite || fetchSite === "same-origin";
}

export async function readWorkflowSyncAccountId(
  auth: {
    api: {
      getSession(input: { headers: Headers }): Promise<unknown>;
    };
  },
  headers: Headers,
  now = Date.now(),
) {
  const session = providerSessionToSnapshot(
    await auth.api.getSession({ headers }),
  );
  return session && isActiveAccountSession(session, now)
    ? session.accountId
    : null;
}

export function readWorkflowSyncIdempotencyKey(headers: Headers) {
  const value = headers.get("idempotency-key");
  return isUuid(value) ? value : null;
}
