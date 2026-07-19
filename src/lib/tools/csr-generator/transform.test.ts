import { describe, expect, it } from "vitest";

import type { CsrGenerationRequest, CsrGeneratorSubject } from "./types";
import { generateCsr } from "./transform";

const subject: CsrGeneratorSubject = {
  commonName: "service.example.test",
  organization: "Example",
  organizationalUnit: "Platform",
  locality: "Shanghai",
  stateOrProvince: "Shanghai",
  country: "cn",
};

function request(
  overrides: Partial<CsrGenerationRequest> = {},
): CsrGenerationRequest {
  return {
    mode: "generate",
    keyAlgorithm: "ecdsa",
    rsaKeySize: 2048,
    hash: "SHA-256",
    curve: "P-256",
    subject,
    subjectAlternativeNames: [
      { type: "dns", value: "service.example.test" },
      { type: "ip", value: "127.0.0.1" },
      { type: "email", value: "admin@example.test" },
      { type: "url", value: "https://service.example.test/identity" },
    ],
    ...overrides,
  } as CsrGenerationRequest;
}

describe("generateCsr", () => {
  it("generates and verifies an ECDSA CSR with normalized identity fields", async () => {
    const result = await generateCsr(request());

    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    expect(result.value.csrPem).toContain("BEGIN CERTIFICATE REQUEST");
    expect(result.value.csrDer[0]).toBe(0x30);
    expect(result.value.report.signature).toMatchObject({
      name: "ECDSA",
      hash: "SHA-256",
      status: "valid",
    });
    expect(result.value.report.publicKey).toMatchObject({
      kind: "ec",
      namedCurve: "P-256",
    });
    expect(result.value.report.subject.displayName).toContain(
      "CN=service.example.test",
    );
    expect(result.value.report.subject.displayName).toContain("C=CN");
    expect(
      result.value.report.requestedExtensions.subjectAlternativeNames,
    ).toEqual([
      { type: "dns", value: "service.example.test" },
      { type: "ip", value: "127.0.0.1" },
      { type: "email", value: "admin@example.test" },
      { type: "url", value: "https://service.example.test/identity" },
    ]);
    expect(result.value.report.requestedExtensions.keyUsage).toEqual([]);
    expect(result.value.report.challengePassword.present).toBe(false);
    expect(result.value.generatedKey?.privateKeyPem).toContain(
      "BEGIN PRIVATE KEY",
    );
    expect(result.value.generatedKey?.publicKeyPem).toContain(
      "BEGIN PUBLIC KEY",
    );
  });

  it("generates and verifies an RSA PKCS#1 v1.5 CSR", async () => {
    const result = await generateCsr(
      request({ keyAlgorithm: "rsa", rsaKeySize: 2048 }),
    );

    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    expect(result.value.report.signature).toMatchObject({
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256",
      status: "valid",
    });
    expect(result.value.report.publicKey).toMatchObject({
      kind: "rsa",
      modulusLength: 2048,
    });

    const imported = await generateCsr({
      ...request({ keyAlgorithm: "rsa", rsaKeySize: 2048 }),
      mode: "import",
      source: {
        kind: "text",
        text: result.value.generatedKey!.privateKeyPem,
      },
    });
    expect(imported.ok, JSON.stringify(imported)).toBe(true);
    if (imported.ok) {
      expect(imported.value.generatedKey).toBeUndefined();
      expect(imported.value.report.fingerprints.spkiSha256).toBe(
        result.value.report.fingerprints.spkiSha256,
      );
    }
  });

  it.each(["jwk", "pem", "der"] as const)(
    "imports an existing private key from %s without echoing it in the result",
    async (format) => {
      const generated = await generateCsr(
        request({ subjectAlternativeNames: [] }),
      );
      expect(generated.ok).toBe(true);
      if (!generated.ok || !generated.value.generatedKey) return;
      const key = generated.value.generatedKey;
      const source =
        format === "jwk"
          ? {
              kind: "text" as const,
              text: JSON.stringify(
                await crypto.subtle.exportKey(
                  "jwk",
                  await crypto.subtle.importKey(
                    "pkcs8",
                    key.privateKeyDer,
                    { name: "ECDSA", namedCurve: "P-256" },
                    true,
                    ["sign"],
                  ),
                ),
              ),
            }
          : format === "pem"
            ? { kind: "text" as const, text: key.privateKeyPem }
            : {
                kind: "file" as const,
                bytes: key.privateKeyDer,
                fileName: "private.der",
              };
      const imported = await generateCsr({
        ...request({ subjectAlternativeNames: [] }),
        mode: "import",
        source,
      });

      expect(imported.ok, JSON.stringify(imported)).toBe(true);
      if (!imported.ok) return;
      expect(imported.value.generatedKey).toBeUndefined();
      expect(imported.value.report.signature.status).toBe("valid");
      expect(JSON.stringify(imported.value)).not.toContain(key.privateKeyPem);
    },
  );

  it("requires identity, validates country and rejects duplicate SAN values", async () => {
    const empty = await generateCsr(
      request({
        subject: {
          ...subject,
          commonName: "",
          organization: "",
          organizationalUnit: "",
          locality: "",
          stateOrProvince: "",
          country: "",
        },
        subjectAlternativeNames: [],
      }),
    );
    expect(empty).toMatchObject({ ok: false, error: { code: "EMPTY_INPUT" } });

    const country = await generateCsr(
      request({ subject: { ...subject, country: "CHN" } }),
    );
    expect(country).toMatchObject({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: expect.stringContaining("two ASCII"),
      },
    });

    const duplicate = await generateCsr(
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
  });

  it.each([
    [{ type: "dns", value: "你好.example" }, "ASCII or Punycode"],
    [{ type: "dns", value: "foo.*.example" }, "left-most"],
    [{ type: "ip", value: "999.1.1.1" }, "IPv4"],
    [{ type: "email", value: "not-an-email" }, "email"],
    [{ type: "url", value: "/relative" }, "absolute URI"],
  ] as const)("rejects invalid SAN values", async (san, message) => {
    const result = await generateCsr(
      request({ subjectAlternativeNames: [san] }),
    );
    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: expect.stringContaining(message),
      },
    });
  });

  it("rejects public, encrypted, unsupported, and oversized private key inputs", async () => {
    const publicKey = await generateCsr(request());
    expect(publicKey.ok).toBe(true);
    if (!publicKey.ok || !publicKey.value.generatedKey) return;

    for (const text of [
      publicKey.value.generatedKey.publicKeyPem,
      "-----BEGIN ENCRYPTED PRIVATE KEY-----\nAAAA\n-----END ENCRYPTED PRIVATE KEY-----",
      "-----BEGIN RSA PRIVATE KEY-----\nAAAA\n-----END RSA PRIVATE KEY-----",
    ]) {
      const result = await generateCsr({
        ...request(),
        mode: "import",
        source: { kind: "text", text },
      });
      expect(result.ok).toBe(false);
    }

    const oversized = await generateCsr({
      ...request(),
      mode: "import",
      source: { kind: "text", text: "x".repeat(1024 * 1024 + 1) },
    });
    expect(oversized).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });

    const wrongAlgorithm = await generateCsr({
      ...request({ keyAlgorithm: "rsa" }),
      mode: "import",
      source: {
        kind: "text",
        text: publicKey.value.generatedKey.privateKeyPem,
      },
    });
    expect(wrongAlgorithm).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "privateKey" },
    });

    const tooManySans = await generateCsr(
      request({
        subjectAlternativeNames: Array.from({ length: 101 }, (_, index) => ({
          type: "dns" as const,
          value: `host-${index}.example.test`,
        })),
      }),
    );
    expect(tooManySans).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });
  });
});
