import { describe, expect, it } from "vitest";

import {
  computeJwkThumbprint,
  decodeKeyPem,
  encodePrivateKeyPem,
  generateKeyPair,
  importKeyMaterial,
  keyInputByteLimit,
} from "./transform";
import type {
  KeyGenerationRequest,
  KeyImportRequest,
  KeyPurpose,
  RsaKeySize,
} from "./types";

const baseRequest: KeyGenerationRequest = {
  purpose: "ecdsa",
  rsaKeySize: 2048,
  hash: "SHA-256",
  curve: "P-256",
};

function importRequest(
  source: KeyImportRequest["source"],
  purpose: KeyPurpose = "ecdsa",
): KeyImportRequest {
  return {
    purpose,
    hash: "SHA-256",
    curve: "P-256",
    derKeyKind: "private",
    source,
  };
}

describe("key pair transformations", () => {
  it("matches the RFC 7638 RSA SHA-256 thumbprint vector", async () => {
    const thumbprint = await computeJwkThumbprint({
      kty: "RSA",
      n: "0vx7agoebGcQSuuPiLJXZptN9nndrQmbXEps2aiAFbWhM78LhWx4cbbfAAtVT86zwu1RK7aPFFxuhDR1L6tSoc_BJECPebWKRXjBZCiFV4n3oknjhMstn64tZ_2W-5JsGY4Hc5n9yBXArwl93lqt7_RN5w6Cf0h4QyQ5v-65YGjQR0_FDW2QvzqY368QQMicAtaSqzs8KJZgnYb9c7d0zgdAZHzu6qMQvRL5hajrn1n91CbOpbISD08qNLyrdkt-bFTWhAI4vMQFh6WeZu0fM4lFd2NcRwr3XPksINHaQ-G_xBniIqbw0Ls1jF44-csFCur-kEgU8awapJzKnqDKgw",
      e: "AQAB",
      alg: "RS256",
      kid: "2011-04-29",
    } as JsonWebKey);

    expect(thumbprint).toBe("NzbLsXh8uDCcd-6MNwXF4W_7noWXFZAfHkxZsRGC9Xs");
  });

  it.each<KeyPurpose>(["rsa-oaep", "rsa-pss", "rsa-pkcs1", "ecdsa", "ecdh"])(
    "generates and exports %s key pairs",
    async (purpose) => {
      const result = await generateKeyPair({ ...baseRequest, purpose });

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.publicKey.pem).toMatch(
        /^-----BEGIN PUBLIC KEY-----/u,
      );
      expect(result.value.privateKey?.pem).toMatch(
        /^-----BEGIN PRIVATE KEY-----/u,
      );
      expect(result.value.report.purpose).toBe(purpose);
      expect(result.value.report.thumbprint).toMatch(/^[A-Za-z0-9_-]{43}$/u);
      expect(result.value.publicText).not.toContain('"d"');
    },
  );

  it.each([
    { purpose: "rsa-oaep" as const, rsaKeySize: 3072 as const },
    { purpose: "rsa-pss" as const, rsaKeySize: 4096 as const },
    { purpose: "ecdsa" as const, curve: "P-384" as const },
    { purpose: "ecdh" as const, curve: "P-521" as const },
  ])("supports the configured key parameters %#", async (configuration) => {
    const generated = await generateKeyPair({
      ...baseRequest,
      ...configuration,
    });

    expect(generated.ok).toBe(true);
    if (!generated.ok) return;
    if ("rsaKeySize" in configuration) {
      expect(generated.value.report.modulusLength).toBe(
        configuration.rsaKeySize,
      );
    } else {
      expect(generated.value.report.curve).toBe(configuration.curve);
    }
  });

  it("round-trips private PEM and derives the matching public key", async () => {
    const generated = await generateKeyPair(baseRequest);
    expect(generated.ok).toBe(true);
    if (!generated.ok || !generated.value.privateKey) return;

    const imported = await importKeyMaterial(
      importRequest({ kind: "text", text: generated.value.privateKey.pem }),
    );

    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.value.privateKey).toBeDefined();
    expect(imported.value.report.sourceFormat).toBe("pkcs8-pem");
    expect(imported.value.report.thumbprint).toBe(
      generated.value.report.thumbprint,
    );
    expect(imported.value.publicKey.jwk).toMatchObject(
      generated.value.publicKey.jwk,
    );
  });

  it("imports public SPKI without manufacturing private material", async () => {
    const generated = await generateKeyPair({
      ...baseRequest,
      purpose: "rsa-pss",
    });
    expect(generated.ok).toBe(true);
    if (!generated.ok) return;

    const imported = await importKeyMaterial(
      importRequest(
        { kind: "text", text: generated.value.publicKey.pem },
        "rsa-pss",
      ),
    );

    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.value.privateKey).toBeUndefined();
    expect(imported.value.report.sourceFormat).toBe("spki-pem");
    expect(imported.value.report.thumbprint).toBe(
      generated.value.report.thumbprint,
    );
  });

  it("imports PKCS#8 DER files", async () => {
    const generated = await generateKeyPair(baseRequest);
    expect(generated.ok).toBe(true);
    if (!generated.ok || !generated.value.privateKey) return;

    const imported = await importKeyMaterial(
      importRequest({
        kind: "file",
        bytes: generated.value.privateKey.der,
        fileName: "private.der",
      }),
    );

    expect(imported.ok).toBe(true);
    if (imported.ok)
      expect(imported.value.report.sourceFormat).toBe("pkcs8-der");
  });

  it("encodes and strictly decodes supported PEM blocks", () => {
    const pem = encodePrivateKeyPem(Uint8Array.from([1, 2, 3, 4]));
    expect(decodeKeyPem(pem)).toMatchObject({
      kind: "private",
      format: "pkcs8-pem",
      bytes: Uint8Array.from([1, 2, 3, 4]),
    });
    expect(() =>
      decodeKeyPem(
        "-----BEGIN RSA PRIVATE KEY-----\nAQID\n-----END RSA PRIVATE KEY-----",
      ),
    ).toThrow(/Only PUBLIC KEY/u);
    expect(() => decodeKeyPem(`${pem}${pem}`)).toThrow(/invalid|multiple/u);
  });

  it("rejects empty, oversized, set, non-extractable, and conflicting JWK input", async () => {
    await expect(
      importKeyMaterial(importRequest({ kind: "text", text: "" })),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "input" },
    });
    await expect(
      importKeyMaterial(
        importRequest({
          kind: "file",
          bytes: new Uint8Array(keyInputByteLimit + 1),
          fileName: "large.der",
        }),
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
    await expect(
      importKeyMaterial(importRequest({ kind: "text", text: '{"keys":[]}' })),
    ).resolves.toMatchObject({
      ok: false,
      error: { message: "JWK Sets are not supported." },
    });
    await expect(
      importKeyMaterial(
        importRequest({
          kind: "text",
          text: JSON.stringify({
            kty: "EC",
            crv: "P-256",
            x: "AQ",
            y: "AQ",
            ext: false,
          }),
        }),
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("ext=false") },
    });
    await expect(
      importKeyMaterial(
        importRequest({
          kind: "text",
          text: JSON.stringify({
            kty: "RSA",
            n: "AQ",
            e: "AQAB",
          }),
        }),
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { message: "The selected purpose requires a EC key." },
    });
  });

  it("rejects conflicting curve, alg, key_ops, and invalid runtime configuration", async () => {
    const generated = await generateKeyPair({
      ...baseRequest,
      purpose: "rsa-pss",
    });
    expect(generated.ok).toBe(true);
    if (!generated.ok) return;
    const publicJwk = generated.value.publicKey.jwk;

    await expect(
      importKeyMaterial(
        importRequest(
          {
            kind: "text",
            text: JSON.stringify({ ...publicJwk, alg: "RS256" }),
          },
          "rsa-pss",
        ),
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { message: "The JWK alg value does not match PS256." },
    });
    await expect(
      importKeyMaterial(
        importRequest(
          {
            kind: "text",
            text: JSON.stringify({ ...publicJwk, key_ops: ["encrypt"] }),
          },
          "rsa-pss",
        ),
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("key_ops") },
    });

    const ec = await generateKeyPair(baseRequest);
    expect(ec.ok).toBe(true);
    if (!ec.ok) return;
    await expect(
      importKeyMaterial({
        ...importRequest({
          kind: "text",
          text: ec.value.publicKey.jwkText,
        }),
        curve: "P-384",
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { message: "The JWK curve does not match P-384." },
    });
    await expect(
      generateKeyPair({
        ...baseRequest,
        rsaKeySize: 1024 as RsaKeySize,
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { path: "configuration" },
    });
  });

  it("fails closed when Web Crypto is unavailable", async () => {
    await expect(
      generateKeyPair(baseRequest, { subtle: null }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "crypto" },
    });
    await expect(
      importKeyMaterial(importRequest({ kind: "text", text: "{}" }), {
        subtle: null,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
  });
});
