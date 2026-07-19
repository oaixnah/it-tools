import "reflect-metadata";

import {
  BasicConstraintsExtension,
  ChallengePasswordAttribute,
  Extension,
  KeyUsageFlags,
  KeyUsagesExtension,
  Pkcs10CertificateRequestGenerator,
  SubjectAlternativeNameExtension,
} from "@peculiar/x509";
import { describe, expect, it } from "vitest";

import { sampleCertificatePem } from "@/test/certificate";
import { sampleCsrPem } from "@/test/csr";
import { base64ToBytes } from "../binary";
import {
  csrInputByteLimit,
  evaluateCsrFindings,
  inspectCsr,
} from "./transform";
import type { CsrReport } from "./types";

function pemBytes(pem = sampleCsrPem) {
  const compact = pem.replace(
    /-----BEGIN (?:NEW )?CERTIFICATE REQUEST-----|-----END (?:NEW )?CERTIFICATE REQUEST-----|\s/gu,
    "",
  );
  return base64ToBytes(compact) as Uint8Array<ArrayBuffer>;
}

function findingReport(
  overrides: Partial<Omit<CsrReport, "findings">> = {},
): Omit<CsrReport, "findings"> {
  return {
    schemaVersion: 1,
    sourceFormat: "pem",
    subject: { displayName: "CN=example", attributes: [] },
    signature: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256", status: "valid" },
    publicKey: { kind: "rsa", name: "RSA", modulusLength: 2048 },
    fingerprints: { csrSha256: "aa", spkiSha256: "bb" },
    attributes: [],
    challengePassword: { present: false, redacted: true },
    requestedExtensions: {
      subjectAlternativeNames: [],
      keyUsage: [],
      extendedKeyUsage: [],
      unknown: [],
    },
    ...overrides,
  };
}

describe("PKCS#10 CSR inspection", () => {
  it("parses a signed RSA CSR into a stable, self-verified report", async () => {
    const result = await inspectCsr({
      source: { kind: "text", text: sampleCsrPem },
    });

    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    expect(result.value.report).toMatchObject({
      schemaVersion: 1,
      sourceFormat: "pem",
      subject: {
        displayName: "CN=csr.example.test, O=Example, O=Second",
        attributes: [
          { type: "CN", oid: "2.5.4.3", values: ["csr.example.test"] },
          { type: "O", oid: "2.5.4.10", values: ["Example"] },
          { type: "O", oid: "2.5.4.10", values: ["Second"] },
        ],
      },
      signature: {
        name: "RSASSA-PKCS1-v1_5",
        hash: "SHA-256",
        status: "valid",
      },
      publicKey: { kind: "rsa", modulusLength: 2048 },
      requestedExtensions: {
        subjectAlternativeNames: [
          { type: "dns", value: "csr.example.test" },
          { type: "ip", value: "127.0.0.1" },
        ],
        keyUsage: ["digital-signature", "key-encipherment"],
        extendedKeyUsage: [{ oid: "1.3.6.1.5.5.7.3.1", name: "server-auth" }],
      },
      challengePassword: { present: false, redacted: true },
    });
    expect(result.value.report.fingerprints.csrSha256).toMatch(
      /^(?:[0-9a-f]{2}:){31}[0-9a-f]{2}$/u,
    );
    expect(result.value.report.fingerprints.spkiSha256).toMatch(
      /^(?:[0-9a-f]{2}:){31}[0-9a-f]{2}$/u,
    );
    expect(JSON.parse(result.value.reportJson)).toEqual(result.value.report);
    expect(result.value.normalizedPem).toMatch(
      /^-----BEGIN CERTIFICATE REQUEST-----/u,
    );
    expect(result.value.report.findings.map((item) => item.code)).toEqual([
      "CA_POLICY_NOT_EVALUATED",
    ]);
  });

  it("accepts NEW CERTIFICATE REQUEST and DER file forms", async () => {
    const alternate = sampleCsrPem
      .replace("BEGIN CERTIFICATE REQUEST", "BEGIN NEW CERTIFICATE REQUEST")
      .replace("END CERTIFICATE REQUEST", "END NEW CERTIFICATE REQUEST");
    const pem = await inspectCsr({ source: { kind: "text", text: alternate } });
    const der = await inspectCsr({
      source: { kind: "file", bytes: pemBytes(), fileName: "request.der" },
    });

    expect(pem.ok, JSON.stringify(pem)).toBe(true);
    expect(der.ok, JSON.stringify(der)).toBe(true);
    if (pem.ok && der.ok) {
      expect(der.value.report.sourceFormat).toBe("der");
      expect(der.value.report.fingerprints).toEqual(
        pem.value.report.fingerprints,
      );
    }
  });

  it("parses ECDSA, CA, unknown critical, and challenge-password requests without exposing the password", async () => {
    const keys = await crypto.subtle.generateKey(
      { name: "ECDSA", namedCurve: "P-256" },
      true,
      ["sign", "verify"],
    );
    const csr = await Pkcs10CertificateRequestGenerator.create({
      name: "CN=ec.example",
      keys,
      signingAlgorithm: { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" },
      extensions: [
        new SubjectAlternativeNameExtension([
          { type: "dns", value: "ec.example" },
        ]),
        new KeyUsagesExtension(
          KeyUsageFlags.digitalSignature | KeyUsageFlags.keyCertSign,
        ),
        new BasicConstraintsExtension(true, 0, true),
        new Extension("1.2.3.4.5", true, Uint8Array.from([0x05, 0x00])),
        new Extension("1.2.3.4.5", false, Uint8Array.from([0x05, 0x00])),
      ],
      attributes: [new ChallengePasswordAttribute("DO_NOT_EXPOSE_42")],
    });

    const result = await inspectCsr({
      source: { kind: "text", text: csr.toString("pem") },
    });

    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.publicKey).toMatchObject({
      kind: "ec",
      namedCurve: "P-256",
    });
    expect(result.value.report.challengePassword).toEqual({
      present: true,
      length: 16,
      redacted: true,
    });
    expect(result.value.report.requestedExtensions.basicConstraints).toEqual({
      ca: true,
      pathLength: 0,
      critical: true,
    });
    expect(result.value.report.requestedExtensions.unknown).toContainEqual({
      oid: "1.2.3.4.5",
      critical: true,
      byteLength: 2,
    });
    expect(result.value.report.findings.map((item) => item.code)).toEqual(
      expect.arrayContaining([
        "UNKNOWN_CRITICAL_EXTENSION",
        "DUPLICATE_EXTENSION",
        "CA_CAPABILITY_REQUESTED",
        "CHALLENGE_PASSWORD_PRESENT",
      ]),
    );
    expect(result.value.reportJson).not.toContain("DO_NOT_EXPOSE_42");
    expect(JSON.stringify(result.value.report)).not.toContain(
      "DO_NOT_EXPOSE_42",
    );
  });

  it("returns a parsed report when the self-signature was changed", async () => {
    const bytes = pemBytes();
    bytes[bytes.length - 1] ^= 0x01;
    const result = await inspectCsr({
      source: { kind: "file", bytes, fileName: "tampered.der" },
    });

    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.signature.status).toBe("invalid");
    expect(result.value.report.findings).toContainEqual(
      expect.objectContaining({ code: "SIGNATURE_INVALID" }),
    );
  });

  it("evaluates signature, key, extension, CA, and challenge risks", () => {
    const findings = evaluateCsrFindings(
      findingReport({
        signature: {
          name: "RSASSA-PKCS1-v1_5",
          hash: "SHA-1",
          status: "indeterminate",
        },
        publicKey: { kind: "rsa", name: "RSA", modulusLength: 1024 },
        challengePassword: { present: true, length: 8, redacted: true },
        requestedExtensions: {
          subjectAlternativeNames: [],
          keyUsage: ["certificate-signing"],
          extendedKeyUsage: [],
          basicConstraints: { ca: true, critical: true },
          unknown: [{ oid: "1.2.3", critical: true, byteLength: 2 }],
        },
      }),
    );

    expect(findings.map((item) => item.code)).toEqual([
      "SIGNATURE_INDETERMINATE",
      "WEAK_SIGNATURE_HASH",
      "WEAK_RSA_KEY",
      "UNKNOWN_CRITICAL_EXTENSION",
      "CA_CAPABILITY_REQUESTED",
      "CHALLENGE_PASSWORD_PRESENT",
      "CA_POLICY_NOT_EVALUATED",
    ]);
  });

  it("rejects empty, oversized, certificate, private-key, multiple, malformed, and trailing input", async () => {
    await expect(
      inspectCsr({ source: { kind: "text", text: "" } }),
    ).resolves.toMatchObject({ ok: false, error: { code: "EMPTY_INPUT" } });
    await expect(
      inspectCsr({
        source: {
          kind: "file",
          bytes: new Uint8Array(csrInputByteLimit + 1),
          fileName: "large.der",
        },
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
    await expect(
      inspectCsr({ source: { kind: "text", text: sampleCertificatePem } }),
    ).resolves.toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("certificates") },
    });
    await expect(
      inspectCsr({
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
      inspectCsr({
        source: { kind: "text", text: sampleCsrPem + sampleCsrPem },
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("Multiple") },
    });
    await expect(
      inspectCsr({
        source: {
          kind: "text",
          text: "-----BEGIN CERTIFICATE REQUEST-----\nAQI$\n-----END CERTIFICATE REQUEST-----",
        },
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    const trailing = new Uint8Array(pemBytes().length + 1);
    trailing.set(pemBytes());
    trailing[trailing.length - 1] = 0;
    await expect(
      inspectCsr({
        source: { kind: "file", bytes: trailing, fileName: "trailing.der" },
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("trailing") },
    });
  });

  it("fails closed when Web Crypto is unavailable", async () => {
    await expect(
      inspectCsr(
        { source: { kind: "text", text: sampleCsrPem } },
        { crypto: null },
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "crypto" },
    });
  });
});
