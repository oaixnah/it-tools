import { describe, expect, it } from "vitest";
import {
  hashFileByteLimit,
  hashTextByteLimit,
} from "@/lib/tools/hash-hmac/transform";
import { executeSriRequest } from "./transform";

const abcDigests = {
  sha256: "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=",
  sha384: "ywB1P0WjXou1oD1pmsZQBycsMqsO3tFjGotgWkP/W+2AhgcroefMI1i67KE0yCWn",
  sha512:
    "3a81oZNherrMQXNJriBBMRLm+k6JqX6iCp7u5ktV05ohkpkqJ0/BqDa6PCOj/uu9RU1EI2Q86A4qmslPpUyknw==",
} as const;

describe("executeSriRequest", () => {
  it("generates selected algorithms in standard strength order", async () => {
    const result = await executeSriRequest({
      mode: "generate",
      input: { kind: "text", text: "abc" },
      algorithms: ["sha512", "sha256", "sha384", "sha256"],
    });
    expect(result).toEqual({
      ok: true,
      value: {
        mode: "generate",
        digests: [
          {
            algorithm: "sha256",
            digest: abcDigests.sha256,
            metadata: `sha256-${abcDigests.sha256}`,
          },
          {
            algorithm: "sha384",
            digest: abcDigests.sha384,
            metadata: `sha384-${abcDigests.sha384}`,
          },
          {
            algorithm: "sha512",
            digest: abcDigests.sha512,
            metadata: `sha512-${abcDigests.sha512}`,
          },
        ],
        text: `sha256-${abcDigests.sha256} sha384-${abcDigests.sha384} sha512-${abcDigests.sha512}`,
        byteLength: 3,
        fileName: undefined,
        downloadName: "sri-integrity.txt",
      },
    });
  });

  it("hashes Unicode, empty text, and exact binary file bytes", async () => {
    const unicode = await executeSriRequest({
      mode: "generate",
      input: { kind: "text", text: "你好😀" },
      algorithms: ["sha384"],
    });
    const empty = await executeSriRequest({
      mode: "generate",
      input: { kind: "text", text: "" },
      algorithms: ["sha256"],
    });
    const file = await executeSriRequest({
      mode: "generate",
      input: {
        kind: "file",
        bytes: Uint8Array.from([0, 255, 1, 254]),
        fileName: "bytes.bin",
      },
      algorithms: ["sha512"],
    });
    expect(unicode).toMatchObject({ ok: true, value: { byteLength: 10 } });
    expect(empty).toMatchObject({
      ok: true,
      value: {
        text: "sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=",
        byteLength: 0,
      },
    });
    expect(file).toMatchObject({
      ok: true,
      value: { byteLength: 4, fileName: "bytes.bin" },
    });
  });

  it("uses only the strongest supported algorithm", async () => {
    const result = await executeSriRequest({
      mode: "verify",
      input: { kind: "text", text: "abc" },
      metadata: `sha256-${abcDigests.sha256} sha512-${"A".repeat(88)}`,
    });
    expect(result).toMatchObject({
      ok: true,
      value: {
        text: `sha512-${abcDigests.sha512}`,
        verification: {
          status: "mismatched",
          strongestAlgorithm: "sha512",
          candidateCount: 1,
        },
      },
    });
  });

  it("accepts any matching candidate at the strongest strength", async () => {
    const result = await executeSriRequest({
      mode: "verify",
      input: { kind: "text", text: "abc" },
      metadata: `sha384-wrong SHA384-${abcDigests.sha384}?future-option sha256-wrong`,
    });
    expect(result).toMatchObject({
      ok: true,
      value: {
        verification: {
          status: "matched",
          strongestAlgorithm: "sha384",
          candidateCount: 2,
          ignoredTokenCount: 0,
        },
      },
    });
  });

  it("reports unsupported-only metadata as unverifiable", async () => {
    const result = await executeSriRequest({
      mode: "verify",
      input: { kind: "text", text: "abc" },
      metadata: "md5-deadbeef blake3-value",
    });
    expect(result).toMatchObject({
      ok: true,
      value: {
        digests: [],
        text: "",
        verification: {
          status: "unverifiable",
          candidateCount: 0,
          ignoredTokenCount: 2,
        },
      },
    });
  });

  it("compares the standard Base64 value case-sensitively", async () => {
    const result = await executeSriRequest({
      mode: "verify",
      input: { kind: "text", text: "abc" },
      metadata: `sha256-${abcDigests.sha256.toLowerCase()}`,
    });
    expect(result).toMatchObject({
      ok: true,
      value: { verification: { status: "mismatched" } },
    });
  });

  it("rejects missing algorithms and verification metadata", async () => {
    await expect(
      executeSriRequest({
        mode: "generate",
        input: { kind: "text", text: "abc" },
        algorithms: [],
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "algorithms" },
    });
    await expect(
      executeSriRequest({
        mode: "verify",
        input: { kind: "text", text: "abc" },
        metadata: "  ",
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "metadata" },
    });
  });

  it("enforces text and file byte limits", async () => {
    await expect(
      executeSriRequest({
        mode: "generate",
        input: { kind: "text", text: "a".repeat(hashTextByteLimit + 1) },
        algorithms: ["sha384"],
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "input" },
    });
    await expect(
      executeSriRequest({
        mode: "generate",
        input: {
          kind: "file",
          bytes: new Uint8Array(hashFileByteLimit + 1),
          fileName: "large.bin",
        },
        algorithms: ["sha384"],
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "input" },
    });
  });

  it("fails closed when Web Crypto is unavailable or rejects", async () => {
    await expect(
      executeSriRequest(
        {
          mode: "generate",
          input: { kind: "text", text: "abc" },
          algorithms: ["sha384"],
        },
        { subtle: null },
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "crypto" },
    });
    await expect(
      executeSriRequest(
        {
          mode: "generate",
          input: { kind: "text", text: "abc" },
          algorithms: ["sha384"],
        },
        {
          subtle: {
            digest: async () => {
              throw new Error("failed");
            },
          } as unknown as SubtleCrypto,
        },
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "crypto" },
    });
  });
});
