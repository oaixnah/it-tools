import { unzipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";

import {
  browserImageCropBatchArchiveRuntime,
  executeImageCropBatchArchive,
} from "./crop-batch";
import {
  maximumRasterImageBatchItems,
  maximumRasterImageBatchOutputBytes,
  type ImageCropBatchArchiveInput,
  type ImageCropBatchArchiveRuntime,
} from "./types";

function output(
  ordinal: number,
  contents: string,
  mimeType: ImageCropBatchArchiveInput["mimeType"] = "image/png",
): ImageCropBatchArchiveInput {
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

describe("image crop batch archive", () => {
  it("creates a deterministic fixed-name ZIP in original batch order", async () => {
    const outputs = [
      output(3, "third", "image/webp"),
      output(1, "first", "image/jpeg"),
    ];
    const first = await executeImageCropBatchArchive(
      outputs,
      browserImageCropBatchArchiveRuntime,
    );
    const second = await executeImageCropBatchArchive(
      outputs,
      browserImageCropBatchArchiveRuntime,
    );
    expect(first).toMatchObject({
      ok: true,
      value: {
        schemaVersion: 1,
        fileName: "cropped-images.zip",
        entries: [
          {
            ordinal: 1,
            fileName: "cropped-image-001.jpg",
            mimeType: "image/jpeg",
          },
          {
            ordinal: 3,
            fileName: "cropped-image-003.webp",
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
      "cropped-image-001.jpg",
      "cropped-image-003.webp",
    ]);
    expect(new TextDecoder().decode(files["cropped-image-001.jpg"])).toBe(
      "first",
    );
    expect(new TextDecoder().decode(files["cropped-image-003.webp"])).toBe(
      "third",
    );
  });

  it("rejects empty, over-count, duplicate ordinal, invalid type, and oversized outputs", async () => {
    expect(
      await executeImageCropBatchArchive(
        [],
        browserImageCropBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "outputs" },
    });
    expect(
      await executeImageCropBatchArchive(
        Array.from({ length: maximumRasterImageBatchItems + 1 }, (_, index) =>
          output(index + 1, "x"),
        ),
        browserImageCropBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "outputs" },
    });
    expect(
      await executeImageCropBatchArchive(
        [output(1, "a"), output(1, "b")],
        browserImageCropBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "outputs.1.ordinal" },
    });
    expect(
      await executeImageCropBatchArchive(
        [{ ...output(1, "x"), mimeType: "image/jpeg" }],
        browserImageCropBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "outputs.0.mimeType" },
    });
    expect(
      await executeImageCropBatchArchive(
        [
          {
            ...output(1, "x"),
            blob: declaredSize(
              output(1, "x").blob,
              maximumRasterImageBatchOutputBytes + 1,
            ),
          },
        ],
        browserImageCropBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "outputs.0.blob" },
    });
  });

  it("maps incomplete reads, archive failures, and oversized ZIPs to stable errors", async () => {
    const base: ImageCropBatchArchiveRuntime = {
      readBlob: vi.fn(async () => new Uint8Array()),
      createZip: vi.fn(() => new Uint8Array([1])),
    };
    expect(
      await executeImageCropBatchArchive([output(1, "x")], base),
    ).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "outputs" },
    });
    expect(
      await executeImageCropBatchArchive([output(1, "x")], {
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
      await executeImageCropBatchArchive([output(1, "x")], {
        readBlob: vi.fn(async () => new Uint8Array([1])),
        createZip: vi.fn(() => oversized),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "archive" },
    });
  });
});
