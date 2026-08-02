import { describe, expect, it } from "vitest";

import {
  automationApiDisplayPrefix,
  createAutomationApiToken,
  parseAutomationApiToken,
  parseCreateAutomationApiKeyRequest,
  parseRunJsonAutomationRequest,
} from "./contracts";

const requestId = "00000000-0000-4000-8000-000000000001";
const keyId = "00000000-0000-4000-8000-000000000002";
const secret = "A".repeat(43);

describe("automation API contracts", () => {
  it("round-trips a scoped token without exposing secret material in its prefix", () => {
    const token = createAutomationApiToken(keyId, secret)!;
    expect(parseAutomationApiToken(token)).toEqual({ keyId, token });
    expect(automationApiDisplayPrefix(keyId)).toBe("itt_v1_00000000…");
    expect(automationApiDisplayPrefix(keyId)).not.toContain(secret);
  });

  it("normalizes exact key creation requests and rejects extra fields", () => {
    expect(
      parseCreateAutomationApiKeyRequest({
        schemaVersion: 1,
        requestId,
        keyId,
        name: "  CI   formatter  ",
        secret,
      }),
    ).toMatchObject({ name: "CI formatter" });
    expect(
      parseCreateAutomationApiKeyRequest({
        schemaVersion: 1,
        requestId,
        keyId,
        name: "CI",
        secret,
        role: "admin",
      }),
    ).toBeNull();
  });

  it("limits JSON execution to the declared operations and 64 KiB UTF-8", () => {
    expect(
      parseRunJsonAutomationRequest({
        schemaVersion: 1,
        requestId,
        operation: "format",
        input: '{"ok":true}',
      }),
    ).not.toBeNull();
    expect(
      parseRunJsonAutomationRequest({
        schemaVersion: 1,
        requestId,
        operation: "fetch",
        input: "https://example.com",
      }),
    ).toBeNull();
    expect(
      parseRunJsonAutomationRequest({
        schemaVersion: 1,
        requestId,
        operation: "format",
        input: "界".repeat(22_000),
      }),
    ).toBeNull();
  });
});
