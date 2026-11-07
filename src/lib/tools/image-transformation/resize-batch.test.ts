import { unzipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";

import {
  browserImageResizeBatchArchiveRuntime,
  executeImageResizeBatchArchive,
} from "./resize-batch";
import {
  maximumRasterImageBatchItems,
  maximumRasterImageBatchOutputBytes,
  type ImageResizeBatchArchiveInput,
  type ImageResizeBatchArchiveRuntime,
} from "./types";

function output(
  ordinal: number,
  contents: string,
  mimeType: ImageResizeBatchArchiveInput["mimeType"] = "image/png",
): ImageResizeBatchArchiveInput {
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

describe("image resize batch archive", () => {
  it("creates a deterministic fixed-name ZIP in original batch order", async () => {
    const outputs = [
      output(3, "third", "image/webp"),
      output(1, "first", "image/jpeg"),
    ];
    const first = await executeImageResizeBatchArchive(
      outputs,
      browserImageResizeBatchArchiveRuntime,
    );
    const second = await executeImageResizeBatchArchive(
      outputs,
      browserImageResizeBatchArchiveRuntime,
    );
    expect(first).toMatchObject({
      ok: true,
      value: {
        schemaVersion: 1,
        fileName: "resized-images.zip",
        entries: [
          {
            ordinal: 1,
            fileName: "resized-image-001.jpg",
            mimeType: "image/jpeg",
          },
          {
            ordinal: 3,
            fileName: "resized-image-003.webp",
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
      "resized-image-001.jpg",
      "resized-image-003.webp",
    ]);
    expect(new TextDecoder().decode(files["resized-image-001.jpg"])).toBe(
      "first",
    );
    expect(new TextDecoder().decode(files["resized-image-003.webp"])).toBe(
      "third",
    );
  });

  it("rejects empty, over-count, duplicate ordinal, invalid type, and oversized outputs", async () => {
    expect(
      await executeImageResizeBatchArchive(
        [],
        browserImageResizeBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "outputs" },
    });
    expect(
      await executeImageResizeBatchArchive(
        Array.from({ length: maximumRasterImageBatchItems + 1 }, (_, index) =>
          output(index + 1, "x"),
        ),
        browserImageResizeBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "outputs" },
    });
    expect(
      await executeImageResizeBatchArchive(
        [output(1, "a"), output(1, "b")],
        browserImageResizeBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "outputs.1.ordinal" },
    });
    expect(
      await executeImageResizeBatchArchive(
        [{ ...output(1, "x"), mimeType: "image/jpeg" }],
        browserImageResizeBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "outputs.0.mimeType" },
    });
    expect(
      await executeImageResizeBatchArchive(
        [
          {
            ...output(1, "x"),
            blob: declaredSize(
              output(1, "x").blob,
              maximumRasterImageBatchOutputBytes + 1,
            ),
          },
        ],
        browserImageResizeBatchArchiveRuntime,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "outputs.0.blob" },
    });
  });

  it("maps incomplete reads, archive failures, and oversized ZIPs to stable errors", async () => {
    const base: ImageResizeBatchArchiveRuntime = {
      readBlob: vi.fn(async () => new Uint8Array()),
      createZip: vi.fn(() => new Uint8Array([1])),
    };
    expect(
      await executeImageResizeBatchArchive([output(1, "x")], base),
    ).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "outputs" },
    });
    expect(
      await executeImageResizeBatchArchive([output(1, "x")], {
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
      await executeImageResizeBatchArchive([output(1, "x")], {
        readBlob: vi.fn(async () => new Uint8Array([1])),
        createZip: vi.fn(() => oversized),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "archive" },
    });
  });
});
