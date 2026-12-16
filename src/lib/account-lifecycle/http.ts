import type { AuthServerConfig } from "@/lib/auth/config";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { readJsonBody } from "@/lib/server/request";
import { readActiveAccountSession } from "@/lib/server/session";

export const accountLifecycleRequestMaximumBytes = 2 * 1_024;

export function readAccountLifecycleJsonBody(request: Request) {
  return readJsonBody(request, accountLifecycleRequestMaximumBytes);
}

export function hasTrustedAccountLifecycleOrigin(
  request: Request,
  config: AuthServerConfig,
) {
  return hasTrustedOrigin(request, new URL(config.baseUrl).origin);
}

export function readAccountLifecycleSession(
  auth: {
    api: {
      getSession(input: { headers: Headers }): Promise<unknown>;
    };
  },
  headers: Headers,
  now = Date.now(),
) {
  return readActiveAccountSession(auth, headers, now);
}
