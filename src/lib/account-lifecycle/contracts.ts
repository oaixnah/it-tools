import { isUuid } from "@/lib/pro/contracts";

export const accountLifecycleSchemaVersion = 1 as const;
export const resetSyncKeyConfirmation = {
  en: "RESET ENCRYPTED SYNC",
  zh: "重置加密同步",
} as const;
export const deleteAccountConfirmation = {
  en: "DELETE MY ACCOUNT",
  zh: "删除我的账号",
} as const;

export type AccountLifecycleOperation = "reset-sync-key" | "delete-account";
export type AccountLifecycleErrorCode =
  | "INVALID_REQUEST"
  | "UNAUTHENTICATED"
  | "REAUTHENTICATION_REQUIRED"
  | "EXTERNAL_CLEANUP_FAILED"
  | "UNAVAILABLE";

export interface AccountLifecycleRequest {
  schemaVersion: typeof accountLifecycleSchemaVersion;
  requestId: string;
  confirmation: string;
}

export type AccountLifecycleResponse =
  | {
      schemaVersion: typeof accountLifecycleSchemaVersion;
      ok: true;
      operation: AccountLifecycleOperation;
      reference: string;
      replayed: boolean;
    }
  | {
      schemaVersion: typeof accountLifecycleSchemaVersion;
      ok: false;
      error: AccountLifecycleErrorCode;
      requestId: string | null;
    };

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function exactKeys(value: object, keys: readonly string[]) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return (
    actual.length === expected.length &&
    actual.every((key, index) => key === expected[index])
  );
}

export function parseAccountLifecycleRequest(
  value: unknown,
  operation: AccountLifecycleOperation,
): AccountLifecycleRequest | null {
  if (
    !record(value) ||
    !exactKeys(value, ["schemaVersion", "requestId", "confirmation"]) ||
    value.schemaVersion !== accountLifecycleSchemaVersion ||
    !isUuid(value.requestId) ||
    typeof value.confirmation !== "string"
  ) {
    return null;
  }
  const allowed =
    operation === "reset-sync-key"
      ? Object.values(resetSyncKeyConfirmation)
      : Object.values(deleteAccountConfirmation);
  return allowed.includes(value.confirmation as never)
    ? (value as unknown as AccountLifecycleRequest)
    : null;
}

export function isAccountLifecycleResponse(
  value: unknown,
): value is AccountLifecycleResponse {
  if (!record(value) || value.schemaVersion !== accountLifecycleSchemaVersion) {
    return false;
  }
  if (value.ok === true) {
    return (
      exactKeys(value, [
        "schemaVersion",
        "ok",
        "operation",
        "reference",
        "replayed",
      ]) &&
      ["reset-sync-key", "delete-account"].includes(String(value.operation)) &&
      isUuid(value.reference) &&
      typeof value.replayed === "boolean"
    );
  }
  return (
    value.ok === false &&
    exactKeys(value, ["schemaVersion", "ok", "error", "requestId"]) &&
    [
      "INVALID_REQUEST",
      "UNAUTHENTICATED",
      "REAUTHENTICATION_REQUIRED",
      "EXTERNAL_CLEANUP_FAILED",
      "UNAVAILABLE",
    ].includes(String(value.error)) &&
    (value.requestId === null || isUuid(value.requestId))
  );
}
