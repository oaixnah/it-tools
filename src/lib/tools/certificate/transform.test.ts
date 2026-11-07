import "reflect-metadata";

import { Extension, X509CertificateGenerator } from "@peculiar/x509";
import { describe, expect, it } from "vitest";

import { sampleCertificatePem } from "@/test/certificate";
import { base64ToBytes } from "../binary";
import {
  certificateInputByteLimit,
  evaluateCertificateFindings,
  inspectCertificate,
} from "./transform";
import type { CertificateReport } from "./types";

function pemBytes() {
  const compact = sampleCertificatePem.replace(
    /-----BEGIN CERTIFICATE-----|-----END CERTIFICATE-----|\s/gu,
    "",
  );
  return base64ToBytes(compact) as Uint8Array<ArrayBuffer>;
}

function findingReport(
  overrides: Partial<Omit<CertificateReport, "findings">> = {},
): Omit<CertificateReport, "findings"> {
  return {
    schemaVersion: 1,
    sourceFormat: "pem",
    serialNumber: "01",
    subject: { displayName: "CN=subject", attributes: [] },
    issuer: { displayName: "CN=issuer", attributes: [] },
    validity: {
      notBefore: "2026-01-01T00:00:00.000Z",
      notAfter: "2027-01-01T00:00:00.000Z",
      status: "current",
    },
    signature: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    publicKey: { kind: "rsa", name: "RSA", modulusLength: 2048 },
    fingerprints: { sha256: "aa", sha1: "bb" },
    extensions: {
      subjectAlternativeNames: [],
      keyUsage: [],
      extendedKeyUsage: [],
      unknown: [],
    },
    selfSigned: "not-self-issued",
    trustEvaluation: "not-evaluated",
    ...overrides,
  };
}

describe("certificate inspection", () => {
  it("parses a single RSA PEM certificate into a stable report", async () => {
    const result = await inspectCertificate({
      source: { kind: "text", text: sampleCertificatePem },
      referenceTime: "2026-07-20T00:00:00.000Z",
    });

    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    expect(result.value.report).toMatchObject({
      schemaVersion: 1,
      sourceFormat: "pem",
      subject: {
        displayName: "CN=example.test, O=Example, O=Second",
        attributes: [
          { type: "CN", oid: "2.5.4.3", values: ["example.test"] },
          { type: "O", oid: "2.5.4.10", values: ["Example"] },
          { type: "O", oid: "2.5.4.10", values: ["Second"] },
        ],
      },
      signature: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      publicKey: { kind: "rsa", modulusLength: 2048 },
      fingerprints: {
        sha256:
          "06:c9:6a:9c:e6:b0:2c:04:83:60:de:44:eb:a1:10:44:17:be:23:40:0f:4a:2c:fc:4f:95:e9:1f:fa:9f:fa:ff",
      },
      extensions: {
        subjectAlternativeNames: [
          { type: "dns", value: "example.test" },
          { type: "ip", value: "127.0.0.1" },
        ],
        keyUsage: ["digital-signature", "key-encipherment"],
        extendedKeyUsage: [{ oid: "1.3.6.1.5.5.7.3.1", name: "server-auth" }],
        basicConstraints: { ca: true, critical: true },
      },
      selfSigned: "verified",
      trustEvaluation: "not-evaluated",
    });
    expect(JSON.parse(result.value.reportJson)).toEqual(result.value.report);
    expect(result.value.normalizedPem).toMatch(/^-----BEGIN CERTIFICATE-----/u);
    expect(result.value.publicKeySpki.byteLength).toBeGreaterThan(256);
    await expect(
      crypto.subtle.importKey(
        "spki",
        result.value.publicKeySpki,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      ),
    ).resolves.toMatchObject({ type: "public" });
    expect(result.value.report.findings.map((item) => item.code)).toEqual(
      expect.arrayContaining([
        "EXPIRING_SOON",
        "KEY_USAGE_BASIC_CONSTRAINTS_MISMATCH",
        "SELF_SIGNED",
        "TRUST_NOT_EVALUATED",
      ]),
    );
  });

  it("parses equivalent DER file bytes without changing fingerprints", async () => {
    const pem = await inspectCertificate({
      source: { kind: "text", text: sampleCertificatePem },
      referenceTime: "2026-07-20T00:00:00.000Z",
    });
    const der = await inspectCertificate({
      source: { kind: "file", bytes: pemBytes(), fileName: "sample.der" },
      referenceTime: "2026-07-20T00:00:00.000Z",
    });

    expect(pem.ok, JSON.stringify(pem)).toBe(true);
    expect(der.ok, JSON.stringify(der)).toBe(true);
    if (pem.ok && der.ok) {
      expect(der.value.report.sourceFormat).toBe("der");
      expect(der.value.report.fingerprints).toEqual(
        pem.value.report.fingerprints,
      );
      expect(der.value.publicKeySpki).toEqual(pem.value.publicKeySpki);
    }
  });

  it("reports an ECDSA P-256 key and preserves unknown critical extensions", async () => {
    const keys = await crypto.subtle.generateKey(
      { name: "ECDSA", namedCurve: "P-256" },
      true,
      ["sign", "verify"],
    );
    const certificate = await X509CertificateGenerator.createSelfSigned({
      serialNumber: "02",
      name: "CN=ec.example",
      notBefore: new Date("2026-01-01T00:00:00.000Z"),
      notAfter: new Date("2027-01-01T00:00:00.000Z"),
      signingAlgorithm: { name: "ECDSA", hash: "SHA-256" },
      keys,
      extensions: [
        new Extension("1.2.3.4.5", true, Uint8Array.from([0x05, 0x00])),
      ],
    });

    const result = await inspectCertificate({
      source: { kind: "text", text: certificate.toString("pem") },
      referenceTime: "2026-07-20T00:00:00.000Z",
    });

    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.publicKey).toMatchObject({
      kind: "ec",
      namedCurve: "P-256",
    });
    await expect(
      crypto.subtle.importKey(
        "spki",
        result.value.publicKeySpki,
        { name: "ECDSA", namedCurve: "P-256" },
        false,
        ["verify"],
      ),
    ).resolves.toMatchObject({ type: "public" });
    expect(result.value.report.extensions.unknown).toContainEqual({
      oid: "1.2.3.4.5",
      critical: true,
      byteLength: 2,
    });
    expect(result.value.report.findings).toContainEqual(
      expect.objectContaining({
        code: "UNKNOWN_CRITICAL_EXTENSION",
        details: { oid: "1.2.3.4.5" },
      }),
    );
  });

  it("evaluates time, algorithm, key, critical-extension, and constraint risks", () => {
    const report = findingReport({
      validity: {
        notBefore: "2026-03-01T00:00:00.000Z",
        notAfter: "2026-03-02T00:00:00.000Z",
        status: "expired",
      },
      signature: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-1" },
      publicKey: { kind: "rsa", name: "RSA", modulusLength: 1024 },
      extensions: {
        subjectAlternativeNames: [],
        keyUsage: ["certificate-signing"],
        extendedKeyUsage: [],
        basicConstraints: { ca: false, critical: true },
        unknown: [{ oid: "1.2.3.4", critical: true, byteLength: 4 }],
      },
      selfSigned: "signature-invalid",
    });
    expect(
      evaluateCertificateFindings(report, new Date("2026-04-01T00:00:00Z")).map(
        (item) => item.code,
      ),
    ).toEqual([
      "EXPIRED",
      "WEAK_SIGNATURE_HASH",
      "WEAK_RSA_KEY",
      "UNKNOWN_CRITICAL_EXTENSION",
      "KEY_USAGE_BASIC_CONSTRAINTS_MISMATCH",
      "SELF_ISSUED_SIGNATURE_INVALID",
      "TRUST_NOT_EVALUATED",
    ]);
  });

  it("reports not-yet-valid, soon-expiring, unsupported-key, and indeterminate states", () => {
    const future = findingReport({
      validity: {
        notBefore: "2026-06-02T00:00:00.000Z",
        notAfter: "2027-01-01T00:00:00.000Z",
        status: "not-yet-valid",
      },
      publicKey: { kind: "ec", name: "ECDSA", namedCurve: "P-192" },
      selfSigned: "indeterminate",
    });
    expect(
      evaluateCertificateFindings(future, new Date("2026-06-01T00:00:00Z")).map(
        (item) => item.code,
      ),
    ).toEqual([
      "NOT_YET_VALID",
      "UNSUPPORTED_PUBLIC_KEY",
      "SELF_SIGNED_INDETERMINATE",
      "TRUST_NOT_EVALUATED",
    ]);

    const soon = findingReport({
      validity: {
        notBefore: "2026-01-01T00:00:00.000Z",
        notAfter: "2026-06-20T00:00:00.000Z",
        status: "current",
      },
    });
    expect(
      evaluateCertificateFindings(soon, new Date("2026-06-01T00:00:00Z"))[0],
    ).toMatchObject({ code: "EXPIRING_SOON", details: { days: 19 } });
  });

  it("rejects empty, oversized, multiple, private-key, CSR, and malformed input", async () => {
    await expect(
      inspectCertificate({ source: { kind: "text", text: "" } }),
    ).resolves.toMatchObject({ ok: false, error: { code: "EMPTY_INPUT" } });
    await expect(
      inspectCertificate({
        source: {
          kind: "file",
          bytes: new Uint8Array(certificateInputByteLimit + 1),
          fileName: "large.der",
        },
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
    await expect(
      inspectCertificate({
        source: {
          kind: "text",
          text: sampleCertificatePem + sampleCertificatePem,
        },
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("multiple") },
    });
    await expect(
      inspectCertificate({
        source: {
          kind: "text",
          text: "-----BEGIN PRIVATE KEY-----\nAQID\n-----END PRIVATE KEY-----",
        },
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("Private keys") },
    });
    await expect(
      inspectCertificate({
        source: {
          kind: "text",
          text: "-----BEGIN CERTIFICATE REQUEST-----\nAQID\n-----END CERTIFICATE REQUEST-----",
        },
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("signing requests") },
    });
    await expect(
      inspectCertificate({
        source: {
          kind: "text",
          text: "-----BEGIN CERTIFICATE-----\nAQI$\n-----END CERTIFICATE-----",
        },
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    await expect(
      inspectCertificate({
        source: {
          kind: "file",
          bytes: Uint8Array.from([0x30, 0x03, 0x01, 0x01, 0xff]),
          fileName: "malformed.der",
        },
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
  });

  it("warns for MD5 signatures", () => {
    const findings = evaluateCertificateFindings(
      findingReport({
        signature: { name: "RSASSA-PKCS1-v1_5", hash: "MD5" },
      }),
      new Date("2026-06-01T00:00:00Z"),
    );

    expect(findings).toContainEqual(
      expect.objectContaining({
        code: "WEAK_SIGNATURE_HASH",
        details: { algorithm: "MD5" },
      }),
    );
  });

  it("warns for unknown signature algorithms", () => {
    const findings = evaluateCertificateFindings(
      findingReport({ signature: { name: "1.2.3.4.5" } }),
      new Date("2026-06-01T00:00:00Z"),
    );

    expect(findings).toContainEqual(
      expect.objectContaining({ code: "UNKNOWN_SIGNATURE_ALGORITHM" }),
    );
  });

  it("fails closed when Web Crypto is unavailable", async () => {
    await expect(
      inspectCertificate(
        { source: { kind: "text", text: sampleCertificatePem } },
        { crypto: null },
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "crypto" },
    });
  });
});
