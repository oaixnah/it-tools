import type { AuthServerConfig } from "@/lib/auth/config";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { readJsonBody } from "@/lib/server/request";
import { readActiveAccountId } from "@/lib/server/session";
import { billingRequestMaximumBytes } from "./service";

export function readBillingJsonBody(request: Request) {
  return readJsonBody(request, billingRequestMaximumBytes);
}

export function hasTrustedBillingOrigin(
  request: Request,
  config: AuthServerConfig,
) {
  return hasTrustedOrigin(request, new URL(config.baseUrl).origin);
}

export function readBillingAccountId(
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
