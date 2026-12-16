import { utf8ByteLength } from "@/lib/shared/bytes";
import { isUuid } from "@/lib/shared/id";

export const automationApiSchemaVersion = 1 as const;
export const automationApiKeyLifetimeMs = 90 * 24 * 60 * 60 * 1_000;
export const automationApiInputMaximumBytes = 64 * 1_024;
export const automationApiOutputMaximumBytes = 256 * 1_024;
export const automationApiRequestMaximumBytes = 72 * 1_024;
export const automationApiKeyNameMaximumCharacters = 60;
export const automationApiOperations = [
  "format",
  "minify",
  "validate",
  "sort",
  "repair",
] as const;

export type AutomationApiOperation = (typeof automationApiOperations)[number];

export interface AutomationApiKeyMetadata {
  id: string;
  name: string;
  displayPrefix: string;
  createdAt: number;
  expiresAt: number;
  lastUsedAt: number | null;
}

export interface CreateAutomationApiKeyRequest {
  schemaVersion: typeof automationApiSchemaVersion;
  requestId: string;
  keyId: string;
  name: string;
  secret: string;
}

export interface RevokeAutomationApiKeyRequest {
  schemaVersion: typeof automationApiSchemaVersion;
  requestId: string;
}

export interface RunJsonAutomationRequest {
  schemaVersion: typeof automationApiSchemaVersion;
  requestId: string;
  operation: AutomationApiOperation;
  input: string;
}

export type AutomationApiErrorCode =
  | "INVALID_REQUEST"
  | "UNAUTHENTICATED"
  | "REAUTHENTICATION_REQUIRED"
  | "ENTITLEMENT_REQUIRED"
  | "QUOTA_EXCEEDED"
  | "RATE_LIMITED"
  | "EXECUTION_FAILED"
  | "UNAVAILABLE";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasExactKeys(value: object, keys: readonly string[]) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return (
    actual.length === expected.length &&
    actual.every((key, index) => key === expected[index])
  );
}

export function normalizeAutomationApiKeyName(name: string) {
  return name.trim().replace(/\s+/gu, " ");
}

export function isAutomationApiKeyName(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const normalized = normalizeAutomationApiKeyName(value);
  return (
    normalized.length > 0 &&
    normalized.length <= automationApiKeyNameMaximumCharacters &&
    !/\p{Cc}/u.test(normalized)
  );
}

export function isAutomationApiSecret(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    value.length !== 43 ||
    !/^[A-Za-z0-9_-]{43}$/u.test(value)
  ) {
    return false;
  }
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  return alphabet.indexOf(value.at(-1)!) % 4 === 0;
}

export function createAutomationApiToken(keyId: string, secret: string) {
  return isUuid(keyId) && isAutomationApiSecret(secret)
    ? `itt_v1_${keyId}_${secret}`
    : null;
}

export function parseAutomationApiToken(value: unknown) {
  if (typeof value !== "string" || value.length !== 87) return null;
  const match = /^itt_v1_([0-9a-f-]{36})_([A-Za-z0-9_-]{43})$/iu.exec(value);
  if (!match || !isUuid(match[1]) || !isAutomationApiSecret(match[2])) {
    return null;
  }
  return { keyId: match[1].toLowerCase(), token: value };
}

export function automationApiDisplayPrefix(keyId: string) {
  return isUuid(keyId) ? `itt_v1_${keyId.slice(0, 8)}…` : null;
}

export function parseCreateAutomationApiKeyRequest(
  value: unknown,
): CreateAutomationApiKeyRequest | null {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, [
      "schemaVersion",
      "requestId",
      "keyId",
      "name",
      "secret",
    ]) ||
    value.schemaVersion !== automationApiSchemaVersion ||
    !isUuid(value.requestId) ||
    !isUuid(value.keyId) ||
    !isAutomationApiKeyName(value.name) ||
    !isAutomationApiSecret(value.secret)
  ) {
    return null;
  }
  return {
    schemaVersion: automationApiSchemaVersion,
    requestId: value.requestId,
    keyId: value.keyId,
    name: normalizeAutomationApiKeyName(value.name),
    secret: value.secret,
  };
}

export function parseRevokeAutomationApiKeyRequest(
  value: unknown,
): RevokeAutomationApiKeyRequest | null {
  return isRecord(value) &&
    hasExactKeys(value, ["schemaVersion", "requestId"]) &&
    value.schemaVersion === automationApiSchemaVersion &&
    isUuid(value.requestId)
    ? { schemaVersion: automationApiSchemaVersion, requestId: value.requestId }
    : null;
}

export function parseRunJsonAutomationRequest(
  value: unknown,
): RunJsonAutomationRequest | null {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, [
      "schemaVersion",
      "requestId",
      "operation",
      "input",
    ]) ||
    value.schemaVersion !== automationApiSchemaVersion ||
    !isUuid(value.requestId) ||
    !automationApiOperations.includes(
      value.operation as AutomationApiOperation,
    ) ||
    typeof value.input !== "string" ||
    utf8ByteLength(value.input) > automationApiInputMaximumBytes
  ) {
    return null;
  }
  return value as unknown as RunJsonAutomationRequest;
}
