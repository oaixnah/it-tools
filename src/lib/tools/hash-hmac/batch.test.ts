import { describe, expect, it } from "vitest";

import {
  createHashBatchManifest,
  hashBatchConcurrency,
  hashBatchSchemaVersion,
  maximumHashBatchInputBytes,
  maximumHashBatchItems,
  maximumHashBatchRetainedOutputBytes,
} from "./batch";

describe("Hash file batch contract", () => {
  it("locks bounded memory, count, concurrency, and report version", () => {
    expect(hashBatchSchemaVersion).toBe(1);
    expect(maximumHashBatchItems).toBe(100);
    expect(maximumHashBatchInputBytes).toBe(100 * 1024 * 1024);
    expect(maximumHashBatchRetainedOutputBytes).toBe(1024 * 1024);
    expect(hashBatchConcurrency).toBe(2);
  });

  it("creates a deterministic content-free manifest and candidate groups", () => {
    const result = createHashBatchManifest({
      mode: "hash",
      algorithm: "SHA-256",
      outputEncoding: "hex",
      items: [
        {
          ordinal: 1,
          fileName: "first.bin",
          byteLength: 5,
          status: "succeeded",
          digest: "abc123",
        },
        {
          ordinal: 2,
          fileName: "copy.bin",
          byteLength: 5,
          status: "succeeded",
          digest: "abc123",
        },
        {
          ordinal: 3,
          fileName: "broken.bin",
          byteLength: 8,
          status: "failed",
          errorCode: "INTERNAL_ERROR",
        },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.manifest.summary).toEqual({
      total: 3,
      succeeded: 2,
      failed: 1,
      cancelled: 0,
      inputBytes: 18,
      duplicateCandidateGroups: 1,
    });
    expect(result.value.manifest.mode).toBe("hash");
    expect(result.value.manifest.duplicateCandidates).toEqual([
      {
        byteLength: 5,
        digest: "abc123",
        files: [
          { ordinal: 1, fileName: "first.bin" },
          { ordinal: 2, fileName: "copy.bin" },
        ],
      },
    ]);
    expect(result.value.downloadName).toBe("it-tools-hash-batch-sha-256.json");
    expect(result.value.text).not.toContain("PRIVATE_BYTES");
    expect(JSON.parse(result.value.text)).toEqual(result.value.manifest);
  });

  it("keeps same digests with different byte lengths out of candidate groups", () => {
    const result = createHashBatchManifest({
      mode: "hash",
      algorithm: "CRC-32",
      outputEncoding: "hex",
      items: [
        {
          ordinal: 1,
          fileName: "a.bin",
          byteLength: 1,
          status: "succeeded",
          digest: "deadbeef",
        },
        {
          ordinal: 2,
          fileName: "b.bin",
          byteLength: 2,
          status: "succeeded",
          digest: "deadbeef",
        },
      ],
    });
    expect(result.ok && result.value.manifest.duplicateCandidates).toEqual([]);
  });

  it("rejects malformed algorithms, ordinals, names, statuses, and results", () => {
    const valid = {
      mode: "hash" as const,
      algorithm: "SHA-256" as const,
      outputEncoding: "hex" as const,
      items: [
        {
          ordinal: 1,
          fileName: "input.bin",
          byteLength: 1,
          status: "succeeded" as const,
          digest: "aa",
        },
        {
          ordinal: 2,
          fileName: "second.bin",
          byteLength: 2,
          status: "succeeded" as const,
          digest: "bb",
        },
      ],
    };
    for (const input of [
      { ...valid, algorithm: "ROT-13" },
      { ...valid, mode: "sign" },
      { ...valid, mode: "hmac", algorithm: "CRC-32" },
      { ...valid, outputEncoding: "binary" },
      { ...valid, items: [valid.items[0]] },
      {
        ...valid,
        items: [{ ...valid.items[0], ordinal: 2 }, valid.items[1]],
      },
      {
        ...valid,
        items: [{ ...valid.items[0], fileName: "bad\nname" }, valid.items[1]],
      },
      {
        ...valid,
        items: [{ ...valid.items[0], status: "failed" }, valid.items[1]],
      },
      {
        ...valid,
        items: [
          {
            ...valid.items[0],
            status: "failed",
            digest: undefined,
            errorCode: "bad-code",
          },
          valid.items[1],
        ],
      },
    ]) {
      expect(createHashBatchManifest(input as never).ok).toBe(false);
    }
  });
});
