import { describe, expect, it } from "vitest";

import {
  aesGcmAdditionalDataByteLimit,
  aesGcmFileByteLimit,
  aesGcmResultTransferables,
  aesGcmTextByteLimit,
  bytesToBase64Url,
  encodeAesGcmValue,
  executeAesGcmRequest,
  parseAesGcmEnvelope,
  serializeAesGcmEnvelope,
} from "./transform";
import type {
  AesGcmDecryptRequest,
  AesGcmEncryptResult,
  AesGcmKeyLength,
  AesGcmResult,
} from "./types";

function hexBytes(value: string) {
  return Uint8Array.from(
    value.match(/../gu)?.map((pair) => Number.parseInt(pair, 16)) ?? [],
  ) as Uint8Array<ArrayBuffer>;
}

function rawKey(hex: string) {
  return {
    kind: "encoded" as const,
    encoded: { encoding: "hex" as const, value: hex },
  };
}

function expectSuccess(
  result: Awaited<ReturnType<typeof executeAesGcmRequest>>,
): AesGcmResult {
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function expectEncrypted(value: AesGcmResult): AesGcmEncryptResult {
  expect(value.operation).toBe("encrypt");
  if (value.operation !== "encrypt") throw new Error("Expected encryption.");
  return value;
}

describe("AES-GCM transform", () => {
  it.each([
    [
      128,
      "00000000000000000000000000000000",
      "58e2fccefa7e3061367f1d57a4e7455a",
    ],
    [
      192,
      "000000000000000000000000000000000000000000000000",
      "cd33b28ac773f74ba00ed1f312572435",
    ],
    [
      256,
      "0000000000000000000000000000000000000000000000000000000000000000",
      "530f8afbc74536b9a963b4f1c4cb738b",
    ],
  ] as [AesGcmKeyLength, string, string][])(
    "matches the NIST empty-plaintext AES-%i-GCM vector",
    async (keyLength, key, expectedTag) => {
      const encrypted = expectEncrypted(
        expectSuccess(
          await executeAesGcmRequest({
            operation: "encrypt",
            key: rawKey(key),
            plaintext: { kind: "text", text: "" },
            iv: { encoding: "hex", value: "000000000000000000000000" },
          }),
        ),
      );
      expect(encrypted.keyLength).toBe(keyLength);
      expect(encrypted.ciphertextBytes).toHaveLength(0);
      expect(encodeAesGcmValue(encrypted.tagBytes, "hex")).toBe(expectedTag);
      expect(encrypted.warnings).toContain(
        "Never reuse the same IV with the same AES-GCM key.",
      );
      const decrypted = await executeAesGcmRequest({
        operation: "decrypt",
        key: rawKey(key),
        outputKind: "text",
        source: {
          kind: "fields",
          iv: { encoding: "hex", value: "000000000000000000000000" },
          ciphertext: {
            kind: "encoded",
            encoded: { encoding: "base64url", value: "" },
          },
          tag: { encoding: "hex", value: expectedTag },
        },
      });
      expect(decrypted).toMatchObject({
        ok: true,
        value: { operation: "decrypt", text: "", authentication: "valid" },
      });
    },
  );

  it("matches the NIST AES-GCM vector with AAD", async () => {
    const plaintext =
      "d9313225f88406e5a55909c5aff5269a" +
      "86a7a9531534f7da2e4c303d8a318a72" +
      "1c3c0c95956809532fcf0e2449a6b525" +
      "b16aedf5aa0de657ba637b39";
    const encrypted = expectEncrypted(
      expectSuccess(
        await executeAesGcmRequest({
          operation: "encrypt",
          key: rawKey("feffe9928665731c6d6a8f9467308308"),
          plaintext: {
            kind: "file",
            bytes: hexBytes(plaintext),
            fileName: "vector.bin",
          },
          iv: { encoding: "hex", value: "cafebabefacedbaddecaf888" },
          additionalData: {
            kind: "encoded",
            encoded: {
              encoding: "hex",
              value: "feedfacedeadbeeffeedfacedeadbeefabaddad2",
            },
          },
        }),
      ),
    );
    expect(encodeAesGcmValue(encrypted.ciphertextBytes, "hex")).toBe(
      "42831ec2217774244b7221b784d0d49c" +
        "e3aa212f2c02a4e035c17e2329aca12e" +
        "21d514b25466931c7d8f6a5aac84aa05" +
        "1ba30b396a0aac973d58e091",
    );
    expect(encodeAesGcmValue(encrypted.tagBytes, "hex")).toBe(
      "5bc94fbc3221a5db94fae95ae7121a47",
    );
  });

  it.each(["hex", "base64", "base64url"] as const)(
    "round-trips Unicode text with a %s key",
    async (encoding) => {
      const keyBytes = Uint8Array.from({ length: 32 }, (_, index) => index);
      const key = {
        kind: "encoded" as const,
        encoded: {
          encoding,
          value: encodeAesGcmValue(keyBytes, encoding),
        },
      };
      const encrypted = expectEncrypted(
        expectSuccess(
          await executeAesGcmRequest(
            {
              operation: "encrypt",
              key,
              plaintext: { kind: "text", text: "你好, AES-GCM 😀" },
              additionalData: { kind: "text", text: "context" },
            },
            {
              randomBytes: (length) =>
                new Uint8Array(length).fill(7) as Uint8Array<ArrayBuffer>,
            },
          ),
        ),
      );
      expect(encrypted.ivBytes).toEqual(new Uint8Array(12).fill(7));
      expect(encrypted.warnings).toEqual([]);

      const decrypted = expectSuccess(
        await executeAesGcmRequest({
          operation: "decrypt",
          key,
          outputKind: "text",
          source: {
            kind: "fields",
            iv: {
              encoding: "base64url",
              value: bytesToBase64Url(encrypted.ivBytes),
            },
            additionalData: { kind: "text", text: "context" },
            ciphertext: {
              kind: "encoded",
              encoded: {
                encoding: "base64url",
                value: bytesToBase64Url(encrypted.ciphertextBytes),
              },
            },
            tag: {
              encoding: "base64url",
              value: bytesToBase64Url(encrypted.tagBytes),
            },
          },
        }),
      );
      expect(decrypted).toMatchObject({
        operation: "decrypt",
        outputKind: "text",
        text: "你好, AES-GCM 😀",
        authentication: "valid",
      });
    },
  );

  it("generates a 256-bit key by default and exports an encryption JWK", async () => {
    const generated = expectSuccess(
      await executeAesGcmRequest(
        { operation: "generate-key" },
        {
          randomBytes: (length) =>
            Uint8Array.from(
              { length },
              (_, index) => index,
            ) as Uint8Array<ArrayBuffer>,
        },
      ),
    );
    expect(generated).toMatchObject({
      operation: "generate-key",
      keyLength: 256,
      jwk: {
        kty: "oct",
        alg: "A256GCM",
        use: "enc",
        key_ops: ["encrypt", "decrypt"],
        ext: true,
      },
    });
    expect(
      generated.operation === "generate-key" && generated.keyBytes,
    ).toEqual(Uint8Array.from({ length: 32 }, (_, index) => index));
    expect(generated.reportJson).not.toContain("AAECAwQ");
  });

  it("accepts a constrained oct JWK and rejects conflicting metadata", async () => {
    const keyBytes = new Uint8Array(16).fill(9);
    const base = {
      kty: "oct",
      k: bytesToBase64Url(keyBytes),
      alg: "A128GCM",
      use: "enc",
      key_ops: ["encrypt", "decrypt"],
    };
    const valid = await executeAesGcmRequest({
      operation: "encrypt",
      key: { kind: "jwk", json: JSON.stringify(base) },
      plaintext: { kind: "text", text: "payload" },
    });
    expect(valid.ok).toBe(true);

    for (const jwk of [
      { ...base, kty: "RSA" },
      { ...base, alg: "A256GCM" },
      { ...base, use: "sig" },
      { ...base, key_ops: ["decrypt"] },
      { ...base, k: `${base.k}=` },
    ]) {
      const result = await executeAesGcmRequest({
        operation: "encrypt",
        key: { kind: "jwk", json: JSON.stringify(jwk) },
        plaintext: { kind: "text", text: "payload" },
      });
      expect(result).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT", path: "key" },
      });
    }
  });

  it.each([
    ["hex", "abc"],
    ["base64", "Zh=="],
    ["base64url", "not+url"],
  ] as const)(
    "rejects malformed or non-canonical %s key input",
    async (encoding, value) => {
      const result = await executeAesGcmRequest({
        operation: "encrypt",
        key: { kind: "encoded", encoded: { encoding, value } },
        plaintext: { kind: "text", text: "payload" },
      });
      expect(result).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT", path: "key" },
      });
    },
  );

  it("serializes and strictly parses the project JSON envelope", async () => {
    const key = rawKey("00112233445566778899aabbccddeeff");
    const encrypted = expectEncrypted(
      expectSuccess(
        await executeAesGcmRequest({
          operation: "encrypt",
          key,
          plaintext: { kind: "text", text: "portable" },
          iv: { encoding: "hex", value: "0102030405060708090a0b0c" },
          additionalData: { kind: "text", text: "metadata" },
        }),
      ),
    );
    const json = serializeAesGcmEnvelope(encrypted);
    expect(json).not.toContain("0011223344556677");
    expect(json).not.toContain("portable");
    expect(encrypted.reportJson).not.toContain(
      bytesToBase64Url(encrypted.ciphertextBytes),
    );
    expect(parseAesGcmEnvelope(json)).toMatchObject({ keyLength: 128 });

    const decrypted = expectSuccess(
      await executeAesGcmRequest({
        operation: "decrypt",
        key,
        source: { kind: "envelope", json },
        outputKind: "text",
      }),
    );
    expect(decrypted).toMatchObject({ operation: "decrypt", text: "portable" });

    const envelope = JSON.parse(json) as Record<string, unknown>;
    expect(() =>
      parseAesGcmEnvelope(JSON.stringify({ ...envelope, version: 2 })),
    ).toThrow("unsupported");
    expect(() =>
      parseAesGcmEnvelope(JSON.stringify({ ...envelope, extra: true })),
    ).toThrow("unknown extra field");
    expect(() =>
      parseAesGcmEnvelope(
        JSON.stringify({ ...envelope, iv: `${envelope.iv}=` }),
      ),
    ).toThrow("canonical Base64URL");
  });

  it("returns the same generic authentication failure for every tampered field", async () => {
    const key = rawKey("00112233445566778899aabbccddeeff");
    const encrypted = expectEncrypted(
      expectSuccess(
        await executeAesGcmRequest({
          operation: "encrypt",
          key,
          plaintext: {
            kind: "file",
            bytes: Uint8Array.of(0, 255, 1),
            fileName: "x.bin",
          },
          iv: { encoding: "hex", value: "0102030405060708090a0b0c" },
          additionalData: { kind: "text", text: "aad" },
        }),
      ),
    );
    const fields: AesGcmDecryptRequest["source"] = {
      kind: "fields",
      iv: {
        encoding: "hex",
        value: encodeAesGcmValue(encrypted.ivBytes, "hex"),
      },
      additionalData: { kind: "text", text: "aad" },
      ciphertext: {
        kind: "file",
        bytes: encrypted.ciphertextBytes,
        fileName: "x.enc",
      },
      tag: {
        encoding: "hex",
        value: encodeAesGcmValue(encrypted.tagBytes, "hex"),
      },
    };
    const changedCiphertext = encrypted.ciphertextBytes.slice();
    changedCiphertext[0] ^= 1;
    const changedTag = encrypted.tagBytes.slice();
    changedTag[0] ^= 1;
    const cases: Array<Pick<AesGcmDecryptRequest, "key" | "source">> = [
      { key: rawKey("10112233445566778899aabbccddeeff"), source: fields },
      {
        key,
        source: {
          ...fields,
          iv: { encoding: "hex", value: "1102030405060708090a0b0c" },
        },
      },
      {
        key,
        source: { ...fields, additionalData: { kind: "text", text: "bad" } },
      },
      {
        key,
        source: {
          ...fields,
          ciphertext: {
            kind: "file",
            bytes: changedCiphertext,
            fileName: "x.enc",
          },
        },
      },
      {
        key,
        source: {
          ...fields,
          tag: { encoding: "hex", value: encodeAesGcmValue(changedTag, "hex") },
        },
      },
    ];
    for (const item of cases) {
      const result = await executeAesGcmRequest({
        operation: "decrypt",
        outputKind: "file",
        ...item,
      });
      expect(result).toEqual({
        ok: false,
        error: {
          code: "INVALID_INPUT",
          path: "ciphertext",
          message:
            "AES-GCM authentication failed. The key, IV, additional data, ciphertext, or tag does not match.",
        },
      });
    }
  });

  it("enforces IV, tag, payload, AAD, key, and output boundaries", async () => {
    const key = rawKey("00112233445566778899aabbccddeeff");
    const cases = [
      executeAesGcmRequest({
        operation: "encrypt",
        key,
        plaintext: { kind: "text", text: "x".repeat(aesGcmTextByteLimit + 1) },
      }),
      executeAesGcmRequest({
        operation: "encrypt",
        key,
        plaintext: {
          kind: "file",
          bytes: new Uint8Array(aesGcmFileByteLimit + 1),
          fileName: "large.bin",
        },
      }),
      executeAesGcmRequest({
        operation: "encrypt",
        key,
        plaintext: { kind: "text", text: "x" },
        additionalData: {
          kind: "text",
          text: "a".repeat(aesGcmAdditionalDataByteLimit + 1),
        },
      }),
      executeAesGcmRequest({
        operation: "encrypt",
        key,
        plaintext: { kind: "text", text: "x" },
        iv: { encoding: "hex", value: "00".repeat(11) },
      }),
      executeAesGcmRequest({
        operation: "encrypt",
        key: rawKey("00".repeat(15)),
        plaintext: { kind: "text", text: "x" },
      }),
    ];
    const results = await Promise.all(cases);
    expect(results.map((result) => !result.ok && result.error.code)).toEqual([
      "LIMIT_EXCEEDED",
      "LIMIT_EXCEEDED",
      "LIMIT_EXCEEDED",
      "INVALID_INPUT",
      "INVALID_INPUT",
    ]);

    const invalidTag = await executeAesGcmRequest({
      operation: "decrypt",
      key,
      outputKind: "file",
      source: {
        kind: "fields",
        iv: { encoding: "hex", value: "00".repeat(12) },
        ciphertext: {
          kind: "encoded",
          encoded: { encoding: "hex", value: "00" },
        },
        tag: { encoding: "hex", value: "00".repeat(15) },
      },
    });
    expect(invalidTag).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "ciphertext" },
    });
  });

  it("rejects authenticated non-UTF-8 bytes only when text output is selected", async () => {
    const key = rawKey("00112233445566778899aabbccddeeff");
    const encrypted = expectEncrypted(
      expectSuccess(
        await executeAesGcmRequest({
          operation: "encrypt",
          key,
          plaintext: {
            kind: "file",
            bytes: Uint8Array.of(0xff, 0xfe),
            fileName: "raw.bin",
          },
        }),
      ),
    );
    const json = serializeAesGcmEnvelope(encrypted);
    const fileResult = await executeAesGcmRequest({
      operation: "decrypt",
      key,
      source: { kind: "envelope", json },
      outputKind: "file",
    });
    const textResult = await executeAesGcmRequest({
      operation: "decrypt",
      key,
      source: { kind: "envelope", json },
      outputKind: "text",
    });
    expect(fileResult).toMatchObject({
      ok: true,
      value: { outputByteLength: 2 },
    });
    expect(textResult).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "outputKind" },
    });
  });

  it("returns only the primary secret or payload buffer as transferable", async () => {
    const generatedResult = await executeAesGcmRequest(
      { operation: "generate-key", keyLength: 128 },
      {
        randomBytes: (length) =>
          new Uint8Array(length).fill(4) as Uint8Array<ArrayBuffer>,
      },
    );
    expect(generatedResult.ok).toBe(true);
    if (
      !generatedResult.ok ||
      generatedResult.value.operation !== "generate-key"
    ) {
      throw new Error("Expected a generated key.");
    }
    expect(aesGcmResultTransferables(generatedResult)).toEqual([
      generatedResult.value.keyBytes.buffer,
    ]);
    expect(
      aesGcmResultTransferables({
        ok: false,
        error: { code: "INVALID_INPUT", message: "bad" },
      }),
    ).toEqual([]);
  });

  it("fails closed when Web Crypto or secure randomness is unavailable", async () => {
    const generated = await executeAesGcmRequest(
      { operation: "generate-key" },
      { randomBytes: null },
    );
    const encrypted = await executeAesGcmRequest(
      {
        operation: "encrypt",
        key: rawKey("00".repeat(16)),
        plaintext: { kind: "text", text: "payload" },
        iv: { encoding: "hex", value: "00".repeat(12) },
      },
      { subtle: null },
    );
    expect(generated).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "crypto" },
    });
    expect(encrypted).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "crypto" },
    });
  });
});
