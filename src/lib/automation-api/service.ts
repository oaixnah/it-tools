import { createHmac } from "node:crypto";

import type { AccountSessionSnapshot } from "@/lib/pro/account-session";
import {
  isActiveAccountSession,
  isFreshAccountSession,
} from "@/lib/pro/account-session";
import {
  getAutomationApiAccess,
  isProEntitlementSnapshot,
} from "@/lib/pro/contracts";
import {
  uniqueHmacCandidates,
  type RegionalHmacKeyring,
} from "@/lib/security/regional-hmac";
import { transformData } from "@/lib/tools/data-format/transform";
import {
  automationApiDisplayPrefix,
  automationApiInputMaximumBytes,
  automationApiKeyLifetimeMs,
  automationApiOutputMaximumBytes,
  automationApiSchemaVersion,
  createAutomationApiToken,
  parseAutomationApiToken,
  type AutomationApiErrorCode,
  type CreateAutomationApiKeyRequest,
  type RevokeAutomationApiKeyRequest,
  type RunJsonAutomationRequest,
} from "./contracts";
import type { AutomationApiRepository } from "./repository";

export interface AutomationEntitlementAdapter {
  readEntitlement(accountId: string, now: number): Promise<unknown>;
}

type ErrorResult = {
  schemaVersion: typeof automationApiSchemaVersion;
  ok: false;
  error: AutomationApiErrorCode;
  requestId: string | null;
  retryAfterSeconds?: number;
  details?: { code: string; line?: number; column?: number };
};

function error(
  code: AutomationApiErrorCode,
  requestId: string | null,
  extra: Pick<ErrorResult, "retryAfterSeconds" | "details"> = {},
): ErrorResult {
  return {
    schemaVersion: automationApiSchemaVersion,
    ok: false,
    error: code,
    requestId,
    ...extra,
  };
}

function hmac(secret: string, context: string, value: string) {
  return createHmac("sha256", secret)
    .update(`it-tools:automation-api:${context}:v1\0`, "utf8")
    .update(value, "utf8")
    .digest("hex");
}

export function createAutomationApiKeyHash(secret: string, token: string) {
  return hmac(secret, "key", token);
}

function createRequestHash(secret: string, kind: string, value: unknown) {
  return hmac(secret, `request:${kind}`, JSON.stringify(value));
}

function requestHashCandidates(
  keyring: RegionalHmacKeyring,
  kind: string,
  value: unknown,
) {
  return uniqueHmacCandidates(keyring, (secret) =>
    createRequestHash(secret, kind, value),
  );
}

async function entitlementAccess(
  entitlements: AutomationEntitlementAdapter,
  accountId: string,
  now: number,
) {
  const snapshot = await entitlements.readEntitlement(accountId, now);
  return isProEntitlementSnapshot(snapshot)
    ? getAutomationApiAccess(snapshot, now)
    : null;
}

export async function listAutomationApiKeys(input: {
  session: AccountSessionSnapshot | null;
  repository: AutomationApiRepository;
  entitlements: AutomationEntitlementAdapter;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  if (!input.session || !isActiveAccountSession(input.session, now)) {
    return error("UNAUTHENTICATED", null);
  }
  try {
    const access = await entitlementAccess(
      input.entitlements,
      input.session.accountId,
      now,
    );
    if (!access) return error("UNAVAILABLE", null);
    return {
      schemaVersion: automationApiSchemaVersion,
      ok: true as const,
      access: access.write ? ("write" as const) : ("none" as const),
      limits: {
        maximumKeys: access.maximumKeys,
        runsPerHour: access.runsPerHour,
      },
      keys: await input.repository.listKeys(input.session.accountId, now),
    };
  } catch {
    return error("UNAVAILABLE", null);
  }
}

export async function createAutomationApiKey(input: {
  session: AccountSessionSnapshot | null;
  request: CreateAutomationApiKeyRequest;
  repository: AutomationApiRepository;
  entitlements: AutomationEntitlementAdapter;
  hmacKeyring: RegionalHmacKeyring;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  if (!input.session || !isActiveAccountSession(input.session, now)) {
    return error("UNAUTHENTICATED", input.request.requestId);
  }
  if (!isFreshAccountSession(input.session, now)) {
    return error("REAUTHENTICATION_REQUIRED", input.request.requestId);
  }
  try {
    const access = await entitlementAccess(
      input.entitlements,
      input.session.accountId,
      now,
    );
    if (!access) return error("UNAVAILABLE", input.request.requestId);
    if (!access.write) {
      return error("ENTITLEMENT_REQUIRED", input.request.requestId);
    }
    const token = createAutomationApiToken(
      input.request.keyId,
      input.request.secret,
    );
    const displayPrefix = automationApiDisplayPrefix(input.request.keyId);
    if (!token || !displayPrefix) {
      return error("INVALID_REQUEST", input.request.requestId);
    }
    const keyHashes = uniqueHmacCandidates(input.hmacKeyring, (secret) =>
      createAutomationApiKeyHash(secret, token),
    );
    const result = await input.repository.createKey({
      accountId: input.session.accountId,
      requestId: input.request.requestId,
      requestHashes: uniqueHmacCandidates(input.hmacKeyring, (secret) =>
        createRequestHash(secret, "create-key", {
          keyId: input.request.keyId,
          name: input.request.name,
          keyHash: createAutomationApiKeyHash(secret, token),
        }),
      ),
      keyId: input.request.keyId,
      keyHashes,
      name: input.request.name,
      displayPrefix,
      now,
      expiresAt: now + automationApiKeyLifetimeMs,
      maximumKeys: access.maximumKeys,
    });
    if (result === "quota_exceeded") {
      return error("QUOTA_EXCEEDED", input.request.requestId);
    }
    if (result === "conflict" || result === "not_found") {
      return error("INVALID_REQUEST", input.request.requestId);
    }
    return {
      schemaVersion: automationApiSchemaVersion,
      ok: true as const,
      reference: input.request.requestId,
      replayed: result === "replayed",
      key: {
        id: input.request.keyId,
        name: input.request.name,
        displayPrefix,
      },
    };
  } catch {
    return error("UNAVAILABLE", input.request.requestId);
  }
}

export async function revokeAutomationApiKey(input: {
  session: AccountSessionSnapshot | null;
  keyId: string;
  request: RevokeAutomationApiKeyRequest;
  repository: AutomationApiRepository;
  entitlements: AutomationEntitlementAdapter;
  hmacKeyring: RegionalHmacKeyring;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  if (!input.session || !isActiveAccountSession(input.session, now)) {
    return error("UNAUTHENTICATED", input.request.requestId);
  }
  if (!isFreshAccountSession(input.session, now)) {
    return error("REAUTHENTICATION_REQUIRED", input.request.requestId);
  }
  try {
    const access = await entitlementAccess(
      input.entitlements,
      input.session.accountId,
      now,
    );
    if (!access) return error("UNAVAILABLE", input.request.requestId);
    const result = await input.repository.revokeKey({
      accountId: input.session.accountId,
      keyId: input.keyId,
      requestId: input.request.requestId,
      requestHashes: requestHashCandidates(input.hmacKeyring, "revoke-key", {
        keyId: input.keyId,
      }),
      now,
    });
    if (result === "conflict" || result === "not_found") {
      return error("INVALID_REQUEST", input.request.requestId);
    }
    return {
      schemaVersion: automationApiSchemaVersion,
      ok: true as const,
      reference: input.request.requestId,
      replayed: result === "replayed",
    };
  } catch {
    return error("UNAVAILABLE", input.request.requestId);
  }
}

export async function runJsonAutomation(input: {
  token: string | null;
  request: RunJsonAutomationRequest;
  repository: AutomationApiRepository;
  entitlements: AutomationEntitlementAdapter;
  hmacKeyring: RegionalHmacKeyring;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  if (
    new TextEncoder().encode(input.request.input).byteLength >
    automationApiInputMaximumBytes
  ) {
    return error("INVALID_REQUEST", input.request.requestId);
  }
  const parsedToken = parseAutomationApiToken(input.token);
  if (!parsedToken) return error("UNAUTHENTICATED", input.request.requestId);
  const keyHashes = uniqueHmacCandidates(input.hmacKeyring, (secret) =>
    createAutomationApiKeyHash(secret, parsedToken.token),
  );
  try {
    const key = await input.repository.authenticateKey({
      keyId: parsedToken.keyId,
      keyHashes,
      now,
    });
    if (!key) return error("UNAUTHENTICATED", input.request.requestId);
    const access = await entitlementAccess(
      input.entitlements,
      key.accountId,
      now,
    );
    if (!access) return error("UNAVAILABLE", input.request.requestId);
    if (!access.write) {
      return error("ENTITLEMENT_REQUIRED", input.request.requestId);
    }
    const requestHashes = requestHashCandidates(input.hmacKeyring, "run-json", {
      operation: input.request.operation,
      input: input.request.input,
    });
    const reservation = await input.repository.reserveRun({
      accountId: key.accountId,
      keyId: parsedToken.keyId,
      keyHash: key.keyHash,
      replacementKeyHash: key.keyHash === keyHashes[0] ? null : keyHashes[0]!,
      requestId: input.request.requestId,
      requestHashes,
      now,
      maximumKeyRunsPerHour: access.runsPerHour,
      maximumAccountRunsPerHour: access.runsPerHour * 2,
    });
    if (reservation.status === "unauthenticated") {
      return error("UNAUTHENTICATED", input.request.requestId);
    }
    if (reservation.status === "conflict") {
      return error("INVALID_REQUEST", input.request.requestId);
    }
    if (reservation.status === "rate_limited") {
      return error("RATE_LIMITED", input.request.requestId, {
        retryAfterSeconds: reservation.retryAfterSeconds,
      });
    }
    const transformed = transformData({
      text: input.request.input,
      sourceFormat: "json",
      operation: input.request.operation,
    });
    if (!transformed.ok) {
      return error("EXECUTION_FAILED", input.request.requestId, {
        details: {
          code: transformed.error.code,
          ...transformed.error.location,
        },
      });
    }
    const output = transformed.value.text;
    if (
      output !== undefined &&
      new TextEncoder().encode(output).byteLength >
        automationApiOutputMaximumBytes
    ) {
      return error("EXECUTION_FAILED", input.request.requestId, {
        details: { code: "LIMIT_EXCEEDED" },
      });
    }
    return {
      schemaVersion: automationApiSchemaVersion,
      ok: true as const,
      reference: input.request.requestId,
      replayed: reservation.status === "replayed",
      result: {
        format: transformed.value.format,
        ...(output === undefined ? {} : { output }),
        warnings: (transformed.value.warnings ?? []).map(({ code }) => code),
      },
    };
  } catch {
    return error("UNAVAILABLE", input.request.requestId);
  }
}
