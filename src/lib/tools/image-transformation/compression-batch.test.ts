import { unzipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";

import {
  browserImageCompressionBatchArchiveRuntime,
  executeImageCompressionBatchArchive,
} from "./compression-batch";
import {
  maximumImageCompressionBatchItems,
  maximumImageCompressionBatchOutputBytes,
  type ImageCompressionBatchArchiveInput,
  type ImageCompressionBatchArchiveRuntime,
} from "./types";

function output(
  ordinal: number,
  contents: string,
  mimeType: ImageCompressionBatchArchiveInput["mimeType"] = "image/png",
): ImageCompressionBatchArchiveInput {
  return {
    ordinal,
    blob: new Blob([contents], { type: mimeType }),
    mimeType,
  };
}

function declaredSize(blob: Blob, size: number) {
  Object.defineProperty(blob, "size", { value: size });
  return blob;
}

describe("image compression batch archive", () => {
  it("creates a deterministic fixed-name ZIP in original batch order", async () => {
    const outputs = [
      output(3, "third", "image/webp"),
      output(1, "first", "image/jpeg"),
    ];
    const first = await executeImageCompressionBatchArchive(
      outputs,
      browserImageCompressionBatchArchiveRuntime,
    );
    const second = await executeImageCompressionBatchArchive(
      outputs,
      browserImageCompressionBatchArchiveRuntime,
    );
    expect(first).toMatchObject({
      ok: true,
      value: {
        schemaVersion: 1,
        fileName: "compressed-images.zip",
        entries: [
          {
            ordinal: 1,
            fileName: "compressed-image-001.jpg",
            mimeType: "image/jpeg",
          },
          {
            ordinal: 3,
            fileName: "compressed-image-003.webp",
            mimeType: "image/webp",
          },
        ],
      },
    });
    expect(second).toMatchObject({ ok: true });
    if (!first.ok || !second.ok) return;
    expect(new Uint8Array(await first.value.blob.arrayBuffer())).toEqual(
      new Uint8Array(await second.value.blob.arrayBuffer()),
    );
    const files = unzipSync(
      new Uint8Array(await first.value.blob.arrayBuffer()),
    );
    expect(Object.keys(files)).toEqual([
      "compressed-image-001.jpg",
      "compressed-image-003.webp",
    ]);
    expect(new TextDecoder().decode(files["compressed-image-001.jpg"])).toBe(
      "first",
    );
    expect(new TextDecoder().decode(files["compressed-image-003.webp"])).toBe(
      "third",
    );
  });

  it("rejects empty, over-count, duplicate ordinal, invalid type, and oversized outputs", async () => {
    expect(
      await executeImageCompressionBatchArchive(
        [],
        browserImageCompressionBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "outputs" },
    });
    expect(
      await executeImageCompressionBatchArchive(
        Array.from({ length: maximumImageCompressionBatchItems + 1 }, (_, i) =>
          output(i + 1, "x"),
        ),
        browserImageCompressionBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "outputs" },
    });
    expect(
      await executeImageCompressionBatchArchive(
        [output(1, "a"), output(1, "b")],
        browserImageCompressionBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "outputs.1.ordinal" },
    });
    expect(
      await executeImageCompressionBatchArchive(
        [
          {
            ...output(1, "x"),
            mimeType: "image/jpeg",
          },
        ],
        browserImageCompressionBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "outputs.0.mimeType" },
    });
    expect(
      await executeImageCompressionBatchArchive(
        [
          {
            ...output(1, "x"),
            blob: declaredSize(
              output(1, "x").blob,
              maximumImageCompressionBatchOutputBytes + 1,
            ),
          },
        ],
        browserImageCompressionBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "outputs.0.blob" },
    });
  });

  it("maps incomplete reads, archive failures, and oversized ZIPs to stable errors", async () => {
    const base: ImageCompressionBatchArchiveRuntime = {
      readBlob: vi.fn(async () => new Uint8Array()),
      createZip: vi.fn(() => new Uint8Array([1])),
    };
    expect(
      await executeImageCompressionBatchArchive([output(1, "x")], base),
    ).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "outputs" },
    });
    expect(
      await executeImageCompressionBatchArchive([output(1, "x")], {
        readBlob: vi.fn(async () => new Uint8Array([1])),
        createZip: vi.fn(() => {
          throw new Error("failed");
        }),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "archive" },
    });
    const oversized = new Uint8Array(1);
    Object.defineProperty(oversized, "byteLength", {
      value: maximumImageCompressionBatchOutputBytes + 1,
    });
    expect(
      await executeImageCompressionBatchArchive([output(1, "x")], {
        readBlob: vi.fn(async () => new Uint8Array([1])),
        createZip: vi.fn(() => oversized),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "archive" },
    });
  });
});
