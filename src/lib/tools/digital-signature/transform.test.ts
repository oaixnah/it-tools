import { describe, expect, it } from "vitest";

import { bytesToBase64 } from "@/lib/tools/binary";
import { inspectCertificate } from "@/lib/tools/certificate/transform";
import type { EcCurve, KeyHash } from "@/lib/tools/key-pair/types";
import { sampleCertificatePem } from "@/test/certificate";
import {
  digitalSignatureFileByteLimit,
  digitalSignatureTextByteLimit,
  ecdsaDerToP1363,
  ecdsaP1363ToDer,
  executeDigitalSignatureRequest,
} from "./transform";
import type {
  DigitalSignatureAlgorithm,
  DigitalSignatureEncoding,
  DigitalSignatureRequest,
  DigitalSignatureResult,
  EcdsaSignatureFormat,
} from "./types";

async function rsaKeys(
  algorithm: "RSA-PSS" | "RSASSA-PKCS1-v1_5",
  hash: KeyHash = "SHA-256",
  modulusLength = 2048,
) {
  const pair = (await crypto.subtle.generateKey(
    {
      name: algorithm,
      hash,
      modulusLength,
      publicExponent: new Uint8Array([1, 0, 1]),
    },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  return {
    privateJwk: JSON.stringify(
      await crypto.subtle.exportKey("jwk", pair.privateKey),
    ),
    publicJwk: JSON.stringify(
      await crypto.subtle.exportKey("jwk", pair.publicKey),
    ),
  };
}

async function ecKeys(curve: EcCurve = "P-256") {
  const pair = (await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: curve },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  return {
    privateJwk: JSON.stringify(
      await crypto.subtle.exportKey("jwk", pair.privateKey),
    ),
    publicJwk: JSON.stringify(
      await crypto.subtle.exportKey("jwk", pair.publicKey),
    ),
  };
}

function signRequest({
  key,
  algorithm = "ecdsa",
  hash = "SHA-256",
  curve = "P-256",
  encoding = "base64",
  format = "der",
  text = "hello 世界",
  pssSaltLength,
}: {
  key: string;
  algorithm?: DigitalSignatureAlgorithm;
  hash?: KeyHash;
  curve?: EcCurve;
  encoding?: DigitalSignatureEncoding;
  format?: EcdsaSignatureFormat;
  text?: string;
  pssSaltLength?: number;
}): DigitalSignatureRequest {
  return {
    mode: "sign",
    algorithm,
    hash,
    curve,
    encoding,
    ecdsaFormat: format,
    data: { kind: "text", text },
    key: { kind: "text", text: key },
    pssSaltLength,
  };
}

function expectSuccess(
  result: Awaited<ReturnType<typeof executeDigitalSignatureRequest>>,
): DigitalSignatureResult {
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("digital signature transform", () => {
  it.each([
    ["P-256", "SHA-256", 64],
    ["P-384", "SHA-384", 96],
    ["P-521", "SHA-512", 132],
  ] as const)(
    "signs and verifies %s ECDSA in DER and IEEE P1363",
    async (curve, hash, rawLength) => {
      const keys = await ecKeys(curve);
      for (const format of ["der", "ieee-p1363"] as const) {
        const signed = expectSuccess(
          await executeDigitalSignatureRequest(
            signRequest({ key: keys.privateJwk, curve, hash, format }),
          ),
        );
        expect(signed.verification).toBe("valid");
        expect(signed.signatureFormat).toBe(format);
        if (format === "der") expect(signed.signatureBytes[0]).toBe(0x30);
        else expect(signed.signatureBytes).toHaveLength(rawLength);

        const verified = expectSuccess(
          await executeDigitalSignatureRequest({
            mode: "verify",
            algorithm: "ecdsa",
            hash,
            curve,
            encoding: "base64",
            ecdsaFormat: "auto",
            data: { kind: "text", text: "hello 世界" },
            key: { kind: "text", text: keys.publicJwk },
            signature: signed.signatureText,
          }),
        );
        expect(verified.verification).toBe("valid");
        expect(verified.signatureFormat).toBe(format);
      }
    },
  );

  it.each(["base64", "base64url", "hex"] as const)(
    "round-trips RSA-PSS with %s encoding and an explicit salt",
    async (encoding) => {
      const keys = await rsaKeys("RSA-PSS");
      const signed = expectSuccess(
        await executeDigitalSignatureRequest(
          signRequest({
            key: keys.privateJwk,
            algorithm: "rsa-pss",
            encoding,
            pssSaltLength: 20,
          }),
        ),
      );
      expect(signed.pssSaltLength).toBe(20);
      expect(signed.signatureFormat).toBe("raw");

      const verified = expectSuccess(
        await executeDigitalSignatureRequest({
          mode: "verify",
          algorithm: "rsa-pss",
          hash: "SHA-256",
          curve: "P-256",
          encoding,
          ecdsaFormat: "auto",
          pssSaltLength: 20,
          data: { kind: "text", text: "hello 世界" },
          key: { kind: "text", text: keys.publicJwk },
          signature: signed.signatureText,
        }),
      );
      expect(verified.verification).toBe("valid");
    },
  );

  it("supports compatibility PKCS#1 v1.5 and reports tampering as invalid", async () => {
    const keys = await rsaKeys("RSASSA-PKCS1-v1_5");
    const signed = expectSuccess(
      await executeDigitalSignatureRequest(
        signRequest({ key: keys.privateJwk, algorithm: "rsa-pkcs1", text: "" }),
      ),
    );
    expect(signed.dataByteLength).toBe(0);
    expect(signed.warnings[0]).toContain("compatibility");

    const verified = expectSuccess(
      await executeDigitalSignatureRequest({
        mode: "verify",
        algorithm: "rsa-pkcs1",
        hash: "SHA-256",
        curve: "P-256",
        encoding: "base64",
        ecdsaFormat: "auto",
        data: { kind: "text", text: "changed" },
        key: { kind: "text", text: keys.publicJwk },
        signature: signed.signatureText,
      }),
    );
    expect(verified.verification).toBe("invalid");
  });

  it("accepts an extracted RSA certificate SPKI only with an RSA algorithm", async () => {
    const inspection = await inspectCertificate({
      source: { kind: "text", text: sampleCertificatePem },
    });
    expect(inspection.ok).toBe(true);
    if (!inspection.ok) return;
    const key = {
      kind: "file" as const,
      bytes: inspection.value.publicKeySpki,
      fileName: "certificate-public-key.der",
    };
    const signature = bytesToBase64(new Uint8Array(256));
    const rsa = await executeDigitalSignatureRequest({
      mode: "verify",
      algorithm: "rsa-pkcs1",
      hash: "SHA-256",
      curve: "P-256",
      encoding: "base64",
      ecdsaFormat: "auto",
      data: { kind: "text", text: "message" },
      key,
      signature,
    });
    expect(rsa).toMatchObject({
      ok: true,
      value: { verification: "invalid", key: { keyType: "RSA" } },
    });

    const ecdsa = await executeDigitalSignatureRequest({
      mode: "verify",
      algorithm: "ecdsa",
      hash: "SHA-256",
      curve: "P-256",
      encoding: "base64",
      ecdsaFormat: "auto",
      data: { kind: "text", text: "message" },
      key: {
        ...key,
        bytes: new Uint8Array(inspection.value.publicKeySpki),
      },
      signature: bytesToBase64(new Uint8Array(64)),
    });
    expect(ecdsa).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "key" },
    });
  });

  it("produces the same deterministic signature for text and equivalent file bytes", async () => {
    const keys = await rsaKeys("RSASSA-PKCS1-v1_5");
    const text = expectSuccess(
      await executeDigitalSignatureRequest(
        signRequest({ key: keys.privateJwk, algorithm: "rsa-pkcs1" }),
      ),
    );
    const file = expectSuccess(
      await executeDigitalSignatureRequest({
        ...signRequest({ key: keys.privateJwk, algorithm: "rsa-pkcs1" }),
        data: {
          kind: "file",
          bytes: new TextEncoder().encode("hello 世界"),
          fileName: "message.txt",
        },
      }),
    );
    expect(file.signatureBytes).toEqual(text.signatureBytes);
    expect(file.fileName).toBe("message.txt");
  });

  it("strictly converts ECDSA DER and P1363 signatures", () => {
    const raw = Uint8Array.from({ length: 64 }, (_, index) => index + 1);
    const der = ecdsaP1363ToDer(raw, "P-256");
    expect(ecdsaDerToP1363(der, "P-256")).toEqual(raw);
    expect(() => ecdsaDerToP1363(Uint8Array.of(...der, 0), "P-256")).toThrow(
      /trailing/u,
    );
    expect(() => ecdsaP1363ToDer(raw.slice(1), "P-256")).toThrow(/64 bytes/u);
  });

  it("rejects incompatible keys, configurations, signatures, and salt lengths", async () => {
    const ec = await ecKeys();
    const rsa = await rsaKeys("RSA-PSS");
    const publicForSigning = await executeDigitalSignatureRequest(
      signRequest({ key: ec.publicJwk }),
    );
    expect(publicForSigning).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "key" },
    });

    const privateForVerify = await executeDigitalSignatureRequest({
      mode: "verify",
      algorithm: "ecdsa",
      hash: "SHA-256",
      curve: "P-256",
      encoding: "base64",
      ecdsaFormat: "auto",
      data: { kind: "text", text: "message" },
      key: { kind: "text", text: ec.privateJwk },
      signature: bytesToBase64(new Uint8Array(64)),
    });
    expect(privateForVerify).toMatchObject({
      ok: false,
      error: { path: "key" },
    });

    const wrongPair = await executeDigitalSignatureRequest(
      signRequest({ key: ec.privateJwk, curve: "P-256", hash: "SHA-384" }),
    );
    expect(wrongPair).toMatchObject({
      ok: false,
      error: { path: "configuration" },
    });

    const badSalt = await executeDigitalSignatureRequest(
      signRequest({
        key: rsa.privateJwk,
        algorithm: "rsa-pss",
        pssSaltLength: 500,
      }),
    );
    expect(badSalt).toMatchObject({
      ok: false,
      error: { path: "pssSaltLength" },
    });

    const malformed = await executeDigitalSignatureRequest({
      mode: "verify",
      algorithm: "ecdsa",
      hash: "SHA-256",
      curve: "P-256",
      encoding: "base64",
      ecdsaFormat: "der",
      data: { kind: "text", text: "message" },
      key: { kind: "text", text: ec.publicJwk },
      signature: bytesToBase64(Uint8Array.of(0x30, 0x00)),
    });
    expect(malformed).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "signature" },
    });
  });

  it("enforces text, file, and key limits and fails closed without Web Crypto", async () => {
    const keys = await ecKeys();
    const tooMuchText = await executeDigitalSignatureRequest(
      signRequest({
        key: keys.privateJwk,
        text: "a".repeat(digitalSignatureTextByteLimit + 1),
      }),
    );
    expect(tooMuchText).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "data" },
    });

    const tooMuchFile = await executeDigitalSignatureRequest({
      ...signRequest({ key: keys.privateJwk }),
      data: {
        kind: "file",
        bytes: new Uint8Array(digitalSignatureFileByteLimit + 1),
        fileName: "large.bin",
      },
    });
    expect(tooMuchFile).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "data" },
    });

    const unavailable = await executeDigitalSignatureRequest(
      signRequest({ key: keys.privateJwk }),
      { subtle: null },
    );
    expect(unavailable).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "crypto" },
    });
  });
});
