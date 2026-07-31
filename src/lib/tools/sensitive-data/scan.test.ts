import { describe, expect, it } from "vitest";

import { scanSecrets } from "./scan";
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
