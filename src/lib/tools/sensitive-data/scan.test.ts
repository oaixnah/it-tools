import { describe, expect, it } from "vitest";

import { scanPersonalData, scanSecrets } from "./scan";
import {
  maximumSensitiveDataFindings,
  maximumSensitiveDataInputBytes,
  maximumSensitiveDataLines,
} from "./types";

const jwt =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signature";

describe("scanSecrets", () => {
  it("finds governed secret forms with exact value-only positions", () => {
    const privateKey = [
      "-----BEGIN PRIVATE KEY-----",
      "cHJpdmF0ZS1ieXRlcw==",
      "-----END PRIVATE KEY-----",
    ].join("\n");
    const source = [
      "Authorization: Bearer bearer-value-123",
      'API_TOKEN="assigned-value-456"',
      "DATABASE_URL=postgresql://alice:uri-password@example.test/app",
      `jwt=${jwt}`,
      privateKey,
    ].join("\n");
    const result = scanSecrets(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.findings.map((item) => item.kind)).toEqual([
      "bearer-token",
      "sensitive-assignment",
      "credential-uri",
      "jwt",
      "private-key",
    ]);
    for (const finding of result.value.report.findings) {
      const matched = source.slice(finding.startOffset, finding.endOffset);
      expect(matched.length).toBeGreaterThan(0);
      expect(finding.startLine).toBeGreaterThan(0);
      expect(finding.startColumn).toBeGreaterThan(0);
      expect(finding.endOffset).toBeGreaterThan(finding.startOffset);
    }
    expect(source.slice(22, 38)).toBe("bearer-value-123");
  });

  it("detects a URI password when it is not covered by an assignment", () => {
    const source = "connect(postgresql://alice:uri-password@example.test/app)";
    const result = scanSecrets(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.findings).toMatchObject([
      {
        kind: "credential-uri",
        rule: "uri-userinfo-password",
        startLine: 1,
      },
    ]);
    const finding = result.value.report.findings[0]!;
    expect(source.slice(finding.startOffset, finding.endOffset)).toBe(
      "uri-password",
    );
  });

  it("uses deterministic leftmost-longest overlap handling", () => {
    const source = `AUTH_TOKEN=${jwt}`;
    const result = scanSecrets(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.findings).toHaveLength(1);
    expect(result.value.report.findings[0]?.kind).toBe("sensitive-assignment");
  });

  it("never includes matching values or source context in its JSON report", () => {
    const marker = "PRIVATE_REPORT_MARKER_81c4";
    const result = scanSecrets(`CLIENT_SECRET=${marker}`);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.reportJson).not.toContain(marker);
    expect(result.value.reportJson).not.toContain("CLIENT_SECRET");
    expect(result.value.fileName).toBe("secret-scan-report.json");
  });

  it("returns an empty finding list for ordinary text", () => {
    const result = scanSecrets("const greeting = 'hello';\nstatus: ready");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.findingCount).toBe(0);
    expect(result.value.report.findings).toEqual([]);
    expect(result.value.report.truncated).toBe(false);
  });

  it("rejects empty, non-text, NUL, byte, and line limits", () => {
    const cases: unknown[] = [
      "",
      42,
      "TOKEN=abcd\0efgh",
      `TOKEN=${"a".repeat(maximumSensitiveDataInputBytes)}`,
      Array.from({ length: maximumSensitiveDataLines + 1 }, () => "x").join(
        "\n",
      ),
    ];
    for (const input of cases) expect(scanSecrets(input).ok).toBe(false);
  });

  it("truncates stable findings at the governed ceiling", () => {
    const source = Array.from(
      { length: maximumSensitiveDataFindings + 5 },
      (_, index) => `TOKEN_${index}=value-${String(index).padStart(5, "0")}`,
    ).join("\n");
    const result = scanSecrets(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.findings).toHaveLength(
      maximumSensitiveDataFindings,
    );
    expect(result.value.report.truncated).toBe(true);
    expect(result.value.report.findings.at(-1)?.id).toBe("finding-10000");
  });
});

describe("scanPersonalData", () => {
  it("finds the four governed candidate forms with UTF-16 positions", () => {
    const source = [
      "😀 Contact alice.smith+demo@example.co.uk",
      "Card 4111 1111 1111 1111",
      "Phone +44 (20) 7946 0958",
      "Host 192.168.10.42",
    ].join("\n");
    const result = scanPersonalData(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.findings.map((item) => item.kind)).toEqual([
      "email",
      "payment-card",
      "international-phone",
      "ipv4",
    ]);
    expect(result.value.report.findings[0]).toMatchObject({
      startOffset: 11,
      startLine: 1,
      startColumn: 12,
      confidence: "candidate",
    });
    for (const finding of result.value.report.findings)
      expect(source.slice(finding.startOffset, finding.endOffset).length).toBe(
        finding.endOffset - finding.startOffset,
      );
  });

  it("requires Luhn-valid 13–19 digit payment card candidates", () => {
    const result = scanPersonalData(
      "valid=3782-822463-10005 invalid=4111 1111 1111 1112 short=424242",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.findings).toMatchObject([
      {
        kind: "payment-card",
        rule: "luhn-payment-card-candidate",
      },
    ]);
  });

  it("requires explicit international phones and strict IPv4 addresses", () => {
    const result = scanPersonalData(
      "plain 202-555-0187; intl +1 202-555-0187; good 8.8.8.8; bad 01.2.3.4 and 256.1.1.1",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.findings.map((item) => item.kind)).toEqual([
      "international-phone",
      "ipv4",
    ]);
  });

  it("rejects malformed email candidates", () => {
    const result = scanPersonalData(
      "bad..dots@example.com .edge@example.com valid@example.com",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.findings).toMatchObject([
      { kind: "email", rule: "email-address-candidate" },
    ]);
    expect(result.value.report.findingCount).toBe(1);
  });

  it("uses leftmost-longest overlap handling across personal data rules", () => {
    const source = "+378282246310005";
    const result = scanPersonalData(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.findings).toMatchObject([
      { kind: "international-phone", startOffset: 0 },
    ]);
  });

  it("never includes matched values or source context in its report", () => {
    const marker = "private.marker.81c4";
    const result = scanPersonalData(`${marker}@example.com`);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.reportJson).not.toContain(marker);
    expect(result.value.reportJson).not.toContain("example.com");
    expect(result.value.fileName).toBe("personal-data-scan-report.json");
    expect(result.value.report.scanKind).toBe("personal-data");
  });

  it("rejects invalid input and enforces governed resource limits", () => {
    const cases: unknown[] = [
      "",
      null,
      "person@example.com\0hidden",
      `person@example.com${"x".repeat(maximumSensitiveDataInputBytes)}`,
      Array.from({ length: maximumSensitiveDataLines + 1 }, () => "x").join(
        "\n",
      ),
    ];
    for (const input of cases) expect(scanPersonalData(input).ok).toBe(false);
  });

  it("truncates stable personal-data findings at the governed ceiling", () => {
    const source = Array.from(
      { length: maximumSensitiveDataFindings + 5 },
      (_, index) => `person${index}@example.com`,
    ).join("\n");
    const result = scanPersonalData(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.findings).toHaveLength(
      maximumSensitiveDataFindings,
    );
    expect(result.value.report.truncated).toBe(true);
  });
});
