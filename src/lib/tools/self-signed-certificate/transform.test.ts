import "reflect-metadata";

import { X509Certificate } from "@peculiar/x509";
import { describe, expect, it } from "vitest";

import type {
  CsrGeneratorSanEntry,
  CsrGeneratorSubject,
} from "@/lib/tools/csr-generator/types";
import type { SelfSignedCertificateGenerationRequest } from "./types";
import { generateSelfSignedCertificate } from "./transform";

const subject: CsrGeneratorSubject = {
  commonName: "service.example.test",
  organization: "Example",
  organizationalUnit: "Platform",
  locality: "Shanghai",
  stateOrProvince: "Shanghai",
  country: "cn",
};
const sans: CsrGeneratorSanEntry[] = [
  { type: "dns", value: "service.example.test" },
  { type: "ip", value: "127.0.0.1" },
];

function request(
  overrides: Partial<SelfSignedCertificateGenerationRequest> = {},
): SelfSignedCertificateGenerationRequest {
  return {
    mode: "generate",
    profile: "tls-server",
    keyAlgorithm: "ecdsa",
    rsaKeySize: 2048,
    hash: "SHA-256",
    curve: "P-256",
    subject,
    subjectAlternativeNames: sans,
    validityDays: 365,
    ...overrides,
  } as SelfSignedCertificateGenerationRequest;
}

describe("generateSelfSignedCertificate", () => {
  it.each([
    ["tls-server", ["1.3.6.1.5.5.7.3.1"]],
    ["tls-client", ["1.3.6.1.5.5.7.3.2"]],
    ["tls-server-client", ["1.3.6.1.5.5.7.3.1", "1.3.6.1.5.5.7.3.2"]],
  ] as const)(
    "generates and verifies the %s ECDSA profile",
    async (profile, eku) => {
      const now = new Date("2026-07-19T12:00:00.000Z");
      const result = await generateSelfSignedCertificate(request({ profile }), {
        now,
      });

      expect(result.ok, JSON.stringify(result)).toBe(true);
      if (!result.ok) return;
      expect(result.value.certificatePem).toContain("BEGIN CERTIFICATE");
      const certificate = new X509Certificate(result.value.certificateDer);
      expect(certificate.serialNumber).toMatch(/^[0-7][0-9a-f]{39}$/u);
      expect(BigInt(`0x${certificate.serialNumber}`)).toBeGreaterThan(0n);
      expect(result.value.report.selfSigned).toBe("verified");
      expect(result.value.report.validity).toMatchObject({
        notBefore: "2026-07-19T11:55:00.000Z",
        notAfter: "2027-07-19T12:00:00.000Z",
        status: "current",
      });
      expect(result.value.report.extensions.basicConstraints).toEqual({
        ca: false,
        critical: true,
      });
      expect(result.value.report.extensions.keyUsage).toEqual([
        "digital-signature",
      ]);
      expect(
        result.value.report.extensions.extendedKeyUsage.map((item) => item.oid),
      ).toEqual(eku);
      expect(result.value.report.extensions.subjectKeyIdentifier).toBe(
        result.value.report.extensions.authorityKeyIdentifier,
      );
      expect(result.value.generatedKey?.privateKeyPem).toContain(
        "BEGIN PRIVATE KEY",
      );
    },
  );

  it("adds RSA key encipherment for server use and imports without echoing the key", async () => {
    const generated = await generateSelfSignedCertificate(
      request({ keyAlgorithm: "rsa", rsaKeySize: 2048 }),
    );
    expect(generated.ok, JSON.stringify(generated)).toBe(true);
    if (!generated.ok || !generated.value.generatedKey) return;
    expect(generated.value.report.extensions.keyUsage).toEqual([
      "digital-signature",
      "key-encipherment",
    ]);

    const imported = await generateSelfSignedCertificate({
      ...request({ keyAlgorithm: "rsa", rsaKeySize: 2048 }),
      mode: "import",
      source: {
        kind: "text",
        text: generated.value.generatedKey.privateKeyPem,
      },
    });
    expect(imported.ok, JSON.stringify(imported)).toBe(true);
    if (!imported.ok) return;
    expect(imported.value.generatedKey).toBeUndefined();
    expect(imported.value.report.publicKey).toEqual(
      generated.value.report.publicKey,
    );
    expect(JSON.stringify(imported.value)).not.toContain("PRIVATE KEY");
  });

  it("allows client identity without a DNS or IP SAN", async () => {
    const result = await generateSelfSignedCertificate(
      request({
        profile: "tls-client",
        subjectAlternativeNames: [
          { type: "email", value: "developer@example.test" },
        ],
      }),
    );
    expect(result.ok, JSON.stringify(result)).toBe(true);
  });

  it("rejects missing server identity and invalid validity", async () => {
    const missingSan = await generateSelfSignedCertificate(
      request({ subjectAlternativeNames: [] }),
    );
    expect(missingSan).toMatchObject({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        path: "subjectAlternativeNames",
      },
    });

    for (const validityDays of [0, 1.5, 3651]) {
      const result = await generateSelfSignedCertificate(
        request({ validityDays }),
      );
      expect(result).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT", path: "validityDays" },
      });
    }
  });

  it("rejects malformed, duplicate, oversized, and mismatched private input", async () => {
    const duplicate = await generateSelfSignedCertificate(
      request({
        subjectAlternativeNames: [
          { type: "dns", value: "EXAMPLE.TEST" },
          { type: "dns", value: "example.test" },
        ],
      }),
    );
    expect(duplicate).toMatchObject({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: expect.stringContaining("duplicates"),
      },
    });

    const oversized = await generateSelfSignedCertificate({
      ...request(),
      mode: "import",
      source: { kind: "text", text: "x".repeat(1024 * 1024 + 1) },
    });
    expect(oversized).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });

    const ec = await generateSelfSignedCertificate(request());
    expect(ec.ok).toBe(true);
    if (!ec.ok || !ec.value.generatedKey) return;
    const mismatch = await generateSelfSignedCertificate({
      ...request({ keyAlgorithm: "rsa" }),
      mode: "import",
      source: { kind: "text", text: ec.value.generatedKey.privateKeyPem },
    });
    expect(mismatch).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "privateKey" },
    });
  });

  it("fails closed without Web Crypto", async () => {
    const result = await generateSelfSignedCertificate(request(), {
      crypto: null,
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "crypto" },
    });
  });
});
