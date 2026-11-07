import { describe, expect, it } from "vitest";

import { redactSensitiveData } from "./scan";
import {
  maximumSensitiveDataFindings,
  maximumSensitiveDataInputBytes,
  maximumSensitiveDataLines,
  maximumSensitiveDataOutputBytes,
} from "./types";

const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkZW1vIn0.demo-signature";

describe("redactSensitiveData", () => {
  it("replaces every governed secret and personal-data kind", () => {
    const source = [
      "Authorization: Bearer bearer-value-123",
      "TOKEN=assigned-value-456",
      "postgresql://alice:uri-password@localhost/app",
      `jwt ${jwt}`,
      "-----BEGIN PRIVATE KEY-----\ncHJpdmF0ZQ==\n-----END PRIVATE KEY-----",
      "person@example.com",
      "4111 1111 1111 1111",
      "+44 (20) 7946 0958",
      "192.0.2.42",
    ].join("\n");
    const result = redactSensitiveData(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.findingCount).toBe(9);
    expect(result.value.redactedText).toContain(
      "Authorization: Bearer [REDACTED_BEARER_TOKEN]",
    );
    expect(result.value.redactedText).toContain("TOKEN=[REDACTED_SECRET]");
    expect(result.value.redactedText).toContain(
      "postgresql://alice:[REDACTED_URI_PASSWORD]@localhost/app",
    );
    expect(result.value.redactedText).toContain("[REDACTED_PRIVATE_KEY]");
    expect(result.value.redactedText).toContain("[REDACTED_JWT]");
    expect(result.value.redactedText).toContain("[REDACTED_EMAIL]");
    expect(result.value.redactedText).toContain("[REDACTED_PAYMENT_CARD]");
    expect(result.value.redactedText).toContain("[REDACTED_PHONE]");
    expect(result.value.redactedText).toContain("[REDACTED_IPV4]");
    expect(result.value.fileName).toBe("redacted.txt");
    expect(result.value.outputBytes).toBeLessThanOrEqual(
      maximumSensitiveDataOutputBytes,
    );
  });

  it("preserves every unmatched UTF-16 code unit and newline", () => {
    const source = "😀 before person@example.com after\r\nnext\nline";
    const result = redactSensitiveData(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.redactedText).toBe(
      "😀 before [REDACTED_EMAIL] after\r\nnext\nline",
    );
    expect(result.value.findings[0]).toMatchObject({
      startOffset: 10,
      startLine: 1,
      startColumn: 11,
    });
  });

  it("uses unified leftmost-longest overlap handling", () => {
    const result = redactSensitiveData(
      `AUTH_TOKEN=${jwt}\nphone=+378282246310005`,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.redactedText).toBe(
      "AUTH_TOKEN=[REDACTED_SECRET]\nphone=[REDACTED_PHONE]",
    );
    expect(result.value.findings.map((item) => item.kind)).toEqual([
      "sensitive-assignment",
      "international-phone",
    ]);
  });

  it("returns ordinary text unchanged with an empty finding list", () => {
    const source = "ordinary text\nwithout governed candidates";
    const result = redactSensitiveData(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.redactedText).toBe(source);
    expect(result.value.findings).toEqual([]);
    expect(result.value.counts).toEqual({});
  });

  it("rejects invalid input and governed byte and line limits", () => {
    const cases: unknown[] = [
      "",
      false,
      "person@example.com\0hidden",
      `TOKEN=${"x".repeat(maximumSensitiveDataInputBytes)}`,
      Array.from({ length: maximumSensitiveDataLines + 1 }, () => "x").join(
        "\n",
      ),
    ];
    for (const input of cases)
      expect(redactSensitiveData(input).ok).toBe(false);
  });

  it("fails closed instead of leaving findings after the 10,000 limit", () => {
    const source = Array.from(
      { length: maximumSensitiveDataFindings + 1 },
      (_, index) => `p${index}@e.co`,
    ).join("\n");
    const result = redactSensitiveData(source);
    expect(result).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "findings" },
    });
  });
});
