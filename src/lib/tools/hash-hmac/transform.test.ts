import { describe, expect, it } from "vitest";
import { calculateChecksumDigest } from "./checksum-digest";
import {
  executeHashRequest,
  hashFileByteLimit,
  hashTextByteLimit,
} from "./transform";
import type {
  ChecksumAlgorithm,
  HashKeyEncoding,
  HashOutputEncoding,
  ShaHashAlgorithm,
} from "./types";

const hashVectors: Record<ShaHashAlgorithm, string> = {
  "SHA-1": "a9993e364706816aba3e25717850c26c9cd0d89d",
  "SHA-256": "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  "SHA-384":
    "cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7",
  "SHA-512":
    "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
};

const hmacVectors: Record<ShaHashAlgorithm, string> = {
  "SHA-1": "de7c9b85b8b78aa6bc8a7a36f70a90701c9db4d9",
  "SHA-256": "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8",
  "SHA-384":
    "d7f4727e2c0b39ae0f1e40cc96f60242d5b7801841cea6fc592c5d3e1ae50700582a96cf35e1e554995fe4e03381c237",
  "SHA-512":
    "b42af09057bac1e2d41708e48a902e09b5ff7f12ab428a4fe86653c73dd248fb82f948a549f7b791a5b41915ee4d1ec3935357e4e2317250d0372afa2ebeeb3a",
};

const checksumVectors: Record<ChecksumAlgorithm, string> = {
  MD5: "900150983cd24fb0d6963f7d28e17f72",
  "CRC-32": "352441c2",
  "CRC-32C": "364b3fb7",
  "BLAKE2b-512":
    "ba80a53f981c4d0d6a2797b69f12f6e94c212f14685ac4b74b12bb6fdbffa2d17d87c5392aab792dc252d5de4533cc9518d38aa8dbf1925ab92386edd4009923",
  "BLAKE2s-256":
    "508c5e8c327c14e2e1a72ba34eeb452f37458b209ed63a294d999b4c86675982",
  "BLAKE3-256":
    "6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85",
};

describe("executeHashRequest", () => {
  it.each(Object.entries(hashVectors) as [ShaHashAlgorithm, string][])(
    "calculates the standard %s vector",
    async (algorithm, expected) => {
      const result = await executeHashRequest({
        mode: "hash",
        algorithm,
        input: { kind: "text", text: "abc" },
        outputEncoding: "hex",
      });
      expect(result).toMatchObject({
        ok: true,
        value: { digest: expected, text: expected, byteLength: 3, match: null },
      });
    },
  );

  it.each(Object.entries(hmacVectors) as [ShaHashAlgorithm, string][])(
    "calculates the standard HMAC %s vector",
    async (algorithm, expected) => {
      const result = await executeHashRequest({
        mode: "hmac",
        algorithm,
        input: {
          kind: "text",
          text: "The quick brown fox jumps over the lazy dog",
        },
        outputEncoding: "hex",
        key: { encoding: "text", value: "key" },
      });
      expect(result).toMatchObject({ ok: true, value: { digest: expected } });
    },
  );

  it.each(Object.entries(checksumVectors) as [ChecksumAlgorithm, string][])(
    "calculates the standard %s vector with the local checksum engine",
    async (algorithm, expected) => {
      const result = await executeHashRequest(
        {
          mode: "hash",
          algorithm,
          input: { kind: "text", text: "abc" },
          outputEncoding: "hex",
        },
        { digest: calculateChecksumDigest },
      );
      expect(result).toMatchObject({
        ok: true,
        value: { digest: expected, text: expected, byteLength: 3, match: null },
      });
    },
  );

  it.each([
    ["hex", checksumVectors.MD5],
    ["base64", "kAFQmDzST7DWlj99KOF/cg=="],
    ["base64url", "kAFQmDzST7DWlj99KOF_cg"],
  ] as [HashOutputEncoding, string][])(
    "encodes local MD5 as %s and compares expected bytes",
    async (outputEncoding, expected) => {
      const result = await executeHashRequest(
        {
          mode: "hash",
          algorithm: "MD5",
          input: { kind: "text", text: "abc" },
          outputEncoding,
          expected,
        },
        { digest: calculateChecksumDigest },
      );
      expect(result).toMatchObject({
        ok: true,
        value: { digest: expected, match: true },
      });
    },
  );

  it("hashes Unicode and binary file bytes with the local engine", async () => {
    const unicode = await executeHashRequest(
      {
        mode: "hash",
        algorithm: "BLAKE3-256",
        input: { kind: "text", text: "你好😀" },
        outputEncoding: "hex",
      },
      { digest: calculateChecksumDigest },
    );
    const file = await executeHashRequest(
      {
        mode: "hash",
        algorithm: "CRC-32",
        input: {
          kind: "file",
          bytes: Uint8Array.from([0, 255, 1, 254]),
          fileName: "bytes.bin",
        },
        outputEncoding: "hex",
      },
      { digest: calculateChecksumDigest },
    );
    expect(unicode).toMatchObject({
      ok: true,
      value: {
        byteLength: 10,
        digest:
          "2493691db4788f26e216fdfd9fe3433912378c607857b6fd70ca88f4e569cf01",
      },
    });
    expect(file).toMatchObject({
      ok: true,
      value: { byteLength: 4, fileName: "bytes.bin" },
    });
  });

  it.each([
    ["text", "key"],
    ["hex", "6b 65 79"],
    ["base64", "a2V5"],
  ] as [HashKeyEncoding, string][])(
    "accepts an HMAC key encoded as %s",
    async (encoding, value) => {
      const result = await executeHashRequest({
        mode: "hmac",
        algorithm: "SHA-256",
        input: { kind: "text", text: "message" },
        outputEncoding: "hex",
        key: { encoding, value },
      });
      expect(result.ok).toBe(true);
      expect(result.ok && result.value.digest).toBe(
        "6e9ef29b75fffc5b7abae527d58fdadb2fe42e7219011976917343065f58ed4a",
      );
    },
  );

  it.each([
    ["hex", hashVectors["SHA-256"]],
    ["base64", "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0="],
    ["base64url", "ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0"],
  ] as [HashOutputEncoding, string][])(
    "encodes SHA-256 as %s and compares expected bytes",
    async (outputEncoding, expected) => {
      const result = await executeHashRequest({
        mode: "hash",
        algorithm: "SHA-256",
        input: { kind: "text", text: "abc" },
        outputEncoding,
        expected: outputEncoding === "hex" ? expected.toUpperCase() : expected,
      });
      expect(result).toMatchObject({
        ok: true,
        value: { digest: expected, match: true },
      });
    },
  );

  it("hashes Unicode, empty text, and empty files as exact bytes", async () => {
    const unicode = await executeHashRequest({
      mode: "hash",
      algorithm: "SHA-256",
      input: { kind: "text", text: "你好😀" },
      outputEncoding: "hex",
    });
    const emptyText = await executeHashRequest({
      mode: "hash",
      algorithm: "SHA-256",
      input: { kind: "text", text: "" },
      outputEncoding: "hex",
    });
    const emptyFile = await executeHashRequest({
      mode: "hash",
      algorithm: "SHA-256",
      input: {
        kind: "file",
        bytes: new Uint8Array(new ArrayBuffer(0)),
        fileName: "empty.bin",
      },
      outputEncoding: "hex",
    });
    expect(unicode).toMatchObject({ ok: true, value: { byteLength: 10 } });
    expect(emptyText).toMatchObject({
      ok: true,
      value: {
        byteLength: 0,
        digest:
          "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      },
    });
    expect(emptyFile).toMatchObject({
      ok: true,
      value: { byteLength: 0, fileName: "empty.bin" },
    });
  });

  it("reports mismatches without rejecting a valid expected digest", async () => {
    const result = await executeHashRequest({
      mode: "hash",
      algorithm: "SHA-256",
      input: { kind: "text", text: "abc" },
      outputEncoding: "hex",
      expected: "00".repeat(32),
    });
    expect(result).toMatchObject({ ok: true, value: { match: false } });
  });

  it("rejects missing or malformed HMAC keys and expected digests", async () => {
    const base = {
      mode: "hmac" as const,
      algorithm: "SHA-256" as const,
      input: { kind: "text" as const, text: "abc" },
      outputEncoding: "hex" as const,
    };
    await expect(executeHashRequest(base)).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "key" },
    });
    await expect(
      executeHashRequest({ ...base, key: { encoding: "text", value: "" } }),
    ).resolves.toMatchObject({ ok: false, error: { path: "key" } });
    await expect(
      executeHashRequest({
        ...base,
        key: { encoding: "hex", value: "xyz" },
      }),
    ).resolves.toMatchObject({ ok: false, error: { path: "key" } });
    await expect(
      executeHashRequest({
        ...base,
        key: { encoding: "base64", value: "a" },
      }),
    ).resolves.toMatchObject({ ok: false, error: { path: "key" } });
    await expect(
      executeHashRequest({
        ...base,
        key: { encoding: "base64", value: "a2V5==" },
      }),
    ).resolves.toMatchObject({ ok: false, error: { path: "key" } });
    await expect(
      executeHashRequest({
        ...base,
        key: { encoding: "text", value: "key" },
        expected: "not-hex",
      }),
    ).resolves.toMatchObject({ ok: false, error: { path: "expected" } });
  });

  it("rejects HMAC for checksum algorithms", async () => {
    await expect(
      executeHashRequest({
        mode: "hmac",
        algorithm: "MD5",
        input: { kind: "text", text: "abc" },
        outputEncoding: "hex",
        key: { encoding: "text", value: "key" },
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "algorithm" },
    });
  });

  it("enforces text and file limits before using Web Crypto", async () => {
    const text = await executeHashRequest({
      mode: "hash",
      algorithm: "SHA-256",
      input: { kind: "text", text: "a".repeat(hashTextByteLimit + 1) },
      outputEncoding: "hex",
    });
    const file = await executeHashRequest({
      mode: "hash",
      algorithm: "SHA-256",
      input: {
        kind: "file",
        bytes: new Uint8Array(new ArrayBuffer(hashFileByteLimit + 1)),
        fileName: "large.bin",
      },
      outputEncoding: "hex",
    });
    expect(text).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "input" },
    });
    expect(file).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "input" },
    });
  });

  it("fails closed when Web Crypto is unavailable or rejects", async () => {
    const request = {
      mode: "hash" as const,
      algorithm: "SHA-256" as const,
      input: { kind: "text" as const, text: "abc" },
      outputEncoding: "hex" as const,
    };
    await expect(
      executeHashRequest(request, { subtle: null }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "crypto" },
    });
    await expect(
      executeHashRequest(request, {
        subtle: {
          digest: async () => {
            throw new Error("failure");
          },
        } as SubtleCrypto,
      }),
    ).resolves.toMatchObject({ ok: false, error: { path: "crypto" } });
  });

  it("fails closed when the local checksum engine is missing or invalid", async () => {
    const request = {
      mode: "hash" as const,
      algorithm: "BLAKE3-256" as const,
      input: { kind: "text" as const, text: "abc" },
      outputEncoding: "hex" as const,
    };
    await expect(executeHashRequest(request)).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "crypto" },
    });
    await expect(
      executeHashRequest(request, {
        digest: async () => Uint8Array.from([1, 2, 3]),
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "crypto" },
    });
  });
});
