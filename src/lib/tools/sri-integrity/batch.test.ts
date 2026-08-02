import { describe, expect, it } from "vitest";

import {
  createSriBatchManifest,
  maximumSriBatchInputBytes,
  maximumSriBatchItems,
  maximumSriBatchRetainedOutputBytes,
  sriBatchConcurrency,
  sriBatchSchemaVersion,
} from "./batch";

describe("SRI file batch contract", () => {
  it("locks bounded memory, count, concurrency, and report version", () => {
    expect(sriBatchSchemaVersion).toBe(1);
    expect(maximumSriBatchItems).toBe(100);
    expect(maximumSriBatchInputBytes).toBe(100 * 1024 * 1024);
    expect(maximumSriBatchRetainedOutputBytes).toBe(1024 * 1024);
    expect(sriBatchConcurrency).toBe(2);
  });

  it("creates a canonical deterministic manifest with partial failure", () => {
    const result = createSriBatchManifest({
      algorithms: ["sha512", "sha256"],
      items: [
        {
          ordinal: 1,
          fileName: "app.js",
          byteLength: 5,
          status: "succeeded",
          metadata: "sha256-first sha512-second",
        },
        {
          ordinal: 2,
          fileName: "broken.css",
          byteLength: 8,
          status: "failed",
          errorCode: "INTERNAL_ERROR",
        },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.manifest).toEqual({
      schemaVersion: 1,
      mode: "generate",
      algorithms: ["sha256", "sha512"],
      summary: {
        total: 2,
        succeeded: 1,
        failed: 1,
        cancelled: 0,
        inputBytes: 13,
      },
      items: [
        {
          ordinal: 1,
          fileName: "app.js",
          byteLength: 5,
          status: "succeeded",
          metadata: "sha256-first sha512-second",
        },
        {
          ordinal: 2,
          fileName: "broken.css",
          byteLength: 8,
          status: "failed",
          errorCode: "INTERNAL_ERROR",
        },
      ],
    });
    expect(JSON.parse(result.value.text)).toEqual(result.value.manifest);
    expect(result.value.text).not.toContain("PRIVATE_BYTES");
    expect(result.value.downloadName).toBe("it-tools-sri-batch.json");
  });

  it("rejects malformed algorithms and report items", () => {
    const valid = {
      algorithms: ["sha384"] as const,
      items: [
        {
          ordinal: 1,
          fileName: "one.js",
          byteLength: 1,
          status: "succeeded" as const,
          metadata: "sha384-one",
        },
        {
          ordinal: 2,
          fileName: "two.js",
          byteLength: 2,
          status: "succeeded" as const,
          metadata: "sha384-two",
        },
      ],
    };
    for (const input of [
      { ...valid, algorithms: [] },
      { ...valid, algorithms: ["sha384", "sha384"] },
      { ...valid, algorithms: ["md5"] },
      { ...valid, items: [valid.items[0]] },
      {
        ...valid,
        items: [{ ...valid.items[0], ordinal: 2 }, valid.items[1]],
      },
      {
        ...valid,
        items: [{ ...valid.items[0], fileName: "../one.js" }, valid.items[1]],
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
            metadata: undefined,
            errorCode: "bad-code",
          },
          valid.items[1],
        ],
      },
    ]) {
      expect(createSriBatchManifest(input as never).ok).toBe(false);
    }
  });
});
