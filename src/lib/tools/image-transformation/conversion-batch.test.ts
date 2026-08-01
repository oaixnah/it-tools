import { unzipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";

import {
  browserImageConversionBatchArchiveRuntime,
  executeImageConversionBatchArchive,
} from "./conversion-batch";
import {
  maximumRasterImageBatchItems,
  maximumRasterImageBatchOutputBytes,
  type ImageConversionBatchArchiveInput,
  type ImageConversionBatchArchiveRuntime,
} from "./types";

function output(
  ordinal: number,
  contents: string,
  mimeType: ImageConversionBatchArchiveInput["mimeType"] = "image/png",
): ImageConversionBatchArchiveInput {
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

describe("image conversion batch archive", () => {
  it("creates a deterministic fixed-name ZIP in original batch order", async () => {
    const outputs = [
      output(3, "third", "image/webp"),
      output(1, "first", "image/jpeg"),
    ];
    const first = await executeImageConversionBatchArchive(
      outputs,
      browserImageConversionBatchArchiveRuntime,
    );
    const second = await executeImageConversionBatchArchive(
      outputs,
      browserImageConversionBatchArchiveRuntime,
    );
    expect(first).toMatchObject({
      ok: true,
      value: {
        schemaVersion: 1,
        fileName: "converted-images.zip",
        entries: [
          {
            ordinal: 1,
            fileName: "converted-image-001.jpg",
            mimeType: "image/jpeg",
          },
          {
            ordinal: 3,
            fileName: "converted-image-003.webp",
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
      "converted-image-001.jpg",
      "converted-image-003.webp",
    ]);
    expect(new TextDecoder().decode(files["converted-image-001.jpg"])).toBe(
      "first",
    );
    expect(new TextDecoder().decode(files["converted-image-003.webp"])).toBe(
      "third",
    );
  });

  it("rejects empty, over-count, duplicate ordinal, invalid type, and oversized outputs", async () => {
    expect(
      await executeImageConversionBatchArchive(
        [],
        browserImageConversionBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "outputs" },
    });
    expect(
      await executeImageConversionBatchArchive(
        Array.from({ length: maximumRasterImageBatchItems + 1 }, (_, index) =>
          output(index + 1, "x"),
        ),
        browserImageConversionBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "outputs" },
    });
    expect(
      await executeImageConversionBatchArchive(
        [output(1, "a"), output(1, "b")],
        browserImageConversionBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "outputs.1.ordinal" },
    });
    expect(
      await executeImageConversionBatchArchive(
        [{ ...output(1, "x"), mimeType: "image/jpeg" }],
        browserImageConversionBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "outputs.0.mimeType" },
    });
    expect(
      await executeImageConversionBatchArchive(
        [
          {
            ...output(1, "x"),
            blob: declaredSize(
              output(1, "x").blob,
              maximumRasterImageBatchOutputBytes + 1,
            ),
          },
        ],
        browserImageConversionBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "outputs.0.blob" },
    });
  });

  it("maps incomplete reads, archive failures, and oversized ZIPs to stable errors", async () => {
    const base: ImageConversionBatchArchiveRuntime = {
      readBlob: vi.fn(async () => new Uint8Array()),
      createZip: vi.fn(() => new Uint8Array([1])),
    };
    expect(
      await executeImageConversionBatchArchive([output(1, "x")], base),
    ).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "outputs" },
    });
    expect(
      await executeImageConversionBatchArchive([output(1, "x")], {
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
      value: maximumRasterImageBatchOutputBytes + 1,
    });
    expect(
      await executeImageConversionBatchArchive([output(1, "x")], {
        readBlob: vi.fn(async () => new Uint8Array([1])),
        createZip: vi.fn(() => oversized),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "archive" },
    });
  });
});
