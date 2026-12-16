import type { AuthServerConfig } from "@/lib/auth/config";
import { isUuid } from "@/lib/pro/contracts";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { readJsonBody } from "@/lib/server/request";
import { readActiveAccountId } from "@/lib/server/session";
import { workflowSyncRequestMaximumBytes } from "./service";

export function readWorkflowSyncJsonBody(request: Request) {
  return readJsonBody(request, workflowSyncRequestMaximumBytes);
}

export function hasTrustedWorkflowSyncOrigin(
  request: Request,
  config: AuthServerConfig,
) {
  return hasTrustedOrigin(request, new URL(config.baseUrl).origin);
}

export function readWorkflowSyncAccountId(
  auth: {
    api: {
      getSession(input: { headers: Headers }): Promise<unknown>;
    };
  },
  headers: Headers,
  now = Date.now(),
) {
  return readActiveAccountId(auth, headers, now);
}

export function readWorkflowSyncIdempotencyKey(headers: Headers) {
  const value = headers.get("idempotency-key");
  return isUuid(value) ? value : null;
}
