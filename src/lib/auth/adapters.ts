import { createFreeEntitlementSnapshot } from "@/lib/pro/account-session";
import type {
  AccountAuthAdapter,
  AccountEntitlementAdapter,
} from "./account-api";
import type { createAuthRuntime } from "./server";

type AuthInstance = ReturnType<typeof createAuthRuntime>["auth"];

export function createBetterAuthAccountAdapter(
  auth: AuthInstance,
): AccountAuthAdapter {
  return {
    readSession(headers) {
      return auth.api.getSession({ headers });
    },
    listSessions(headers) {
      return auth.api.listSessions({ headers });
    },
  };
}

export function createFreeAccountEntitlementAdapter(): AccountEntitlementAdapter {
  return {
    async readEntitlement(accountId, now) {
      return createFreeEntitlementSnapshot(accountId, now);
    },
  };
}
