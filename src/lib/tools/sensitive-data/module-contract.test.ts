import { describe, expect, it } from "vitest";

import { getTool, hasToolCapability } from "../registry";
import {
  personalSensitiveDataKinds,
  secretSensitiveDataKinds,
  sensitiveDataRedactionPlaceholders,
  sensitiveDataToolSlugs,
} from "./module-contract";
import { redactSensitiveData, scanPersonalData, scanSecrets } from "./scan";
import {
  maximumSensitiveDataFindings,
  maximumSensitiveDataInputBytes,
  maximumSensitiveDataLines,
  maximumSensitiveDataOutputBytes,
  maximumSensitiveDataReportBytes,
} from "./types";

const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkZW1vIn0.signature";

describe("sensitive data safety module contract", () => {
  it("locks shared kinds and resource limits", () => {
    expect([
      ...secretSensitiveDataKinds,
      ...personalSensitiveDataKinds,
    ]).toEqual(Object.keys(sensitiveDataRedactionPlaceholders));
    expect({
      input: maximumSensitiveDataInputBytes,
      lines: maximumSensitiveDataLines,
      findings: maximumSensitiveDataFindings,
      report: maximumSensitiveDataReportBytes,
      redactedOutput: maximumSensitiveDataOutputBytes,
    }).toEqual({
      input: 1024 * 1024,
      lines: 100_000,
      findings: 10_000,
      report: 4 * 1024 * 1024,
      redactedOutput: 2 * 1024 * 1024,
    });
  });

  it("keeps scanner reports value-free and redaction irreversible", () => {
    const secretMarker = "MODULE_PRIVATE_SECRET_31f8";
    const personalMarker = "module.private.person";
    const secrets = scanSecrets(
      `Authorization: Bearer ${secretMarker}\nTOKEN=assigned-private\n${jwt}`,
    );
    const personal = scanPersonalData(
      `${personalMarker}@example.com\n4111 1111 1111 1111\n+44 20 7946 0958\n192.0.2.42`,
    );
    const redacted = redactSensitiveData(
      `Authorization: Bearer ${secretMarker}\n${personalMarker}@example.com`,
    );
    expect(secrets.ok).toBe(true);
    expect(personal.ok).toBe(true);
    expect(redacted.ok).toBe(true);
    if (!secrets.ok || !personal.ok || !redacted.ok) return;
    expect(secrets.value.reportJson).not.toContain(secretMarker);
    expect(personal.value.reportJson).not.toContain(personalMarker);
    expect(redacted.value.redactedText).not.toContain(secretMarker);
    expect(redacted.value.redactedText).not.toContain(personalMarker);
    expect(redacted.value.redactedText).toContain("[REDACTED_BEARER_TOKEN]");
    expect(redacted.value.redactedText).toContain("[REDACTED_EMAIL]");
    expect(redacted.value).not.toHaveProperty("mapping");
  });

  it("locks local secret zero-persistence registration and mutual relations", () => {
    for (const slug of sensitiveDataToolSlugs) {
      const tool = getTool(slug)!;
      expect(tool).toMatchObject({
        category: "network-security",
        executionMode: "local",
        sensitivity: "secret",
        privacy: { retention: "none" },
        capabilities: ["offline", "file-input", "file-output"],
        requiredPlan: "free",
        workspace: { ports: [], persistence: "disabled" },
      });
      expect(hasToolCapability(tool, "history")).toBe(false);
      expect(tool.relatedTools).toEqual(
        expect.arrayContaining(
          sensitiveDataToolSlugs.filter((candidate) => candidate !== slug),
        ),
      );
    }
  });
});
