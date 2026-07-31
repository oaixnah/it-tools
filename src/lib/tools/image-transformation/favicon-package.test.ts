import { unzipSync, zipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";

import {
  maximumImagePackageOutputBytes,
  maximumRasterImageInputBytes,
  type FaviconPackageRuntime,
  type RasterImageMimeType,
} from "./types";
import {
  createPngIco,
  executeFaviconPackage,
  faviconPackageFiles,
} from "./favicon-package";

const signatures: Record<RasterImageMimeType, number[]> = {
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/jpeg": [0xff, 0xd8, 0xff, 0xe0],
  "image/webp": [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50],
};

function imageFile(mime: RasterImageMimeType = "image/png") {
  return new File([new Uint8Array(signatures[mime])], "private-logo.png", {
    type: mime,
  });
}

function runtime(
  overrides: Partial<FaviconPackageRuntime> = {},
): FaviconPackageRuntime {
  return {
    decode: vi.fn(async () => ({
      width: 1200,
      height: 600,
      source: {} as CanvasImageSource,
      close: vi.fn(),
    })),
    renderSquare: vi.fn(
      async (_image, size) =>
        new Blob(
          [
            new Uint8Array([
              0x89,
              0x50,
              0x4e,
              0x47,
              0x0d,
              0x0a,
              0x1a,
              0x0a,
              size,
            ]),
          ],
          { type: "image/png" },
        ),
    ),
    createZip: (files) =>
      zipSync(files, { mtime: new Date(1980, 0, 1, 0, 0, 0) }),
    ...overrides,
  };
}

describe("favicon package", () => {
  it("builds a PNG-compressed multi-entry ICO directory", () => {
    const images = [16, 32, 48].map((size) => ({
      size,
      bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, size]),
    }));
    const result = createPngIco(images);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const view = new DataView(result.value.buffer);
    expect(view.getUint16(0, true)).toBe(0);
    expect(view.getUint16(2, true)).toBe(1);
    expect(view.getUint16(4, true)).toBe(3);
    expect(Array.from(result.value.slice(6, 9))).toEqual([16, 16, 0]);
    expect(view.getUint16(12, true)).toBe(32);
    expect(view.getUint32(18, true)).toBe(54);
    expect(Array.from(result.value.slice(54, 62))).toEqual([
      0x89, 0x50, 0x4e, 0x47, 16, 0x89, 0x50, 0x4e,
    ]);
  });

  it.each([
    [[]],
    [[{ size: 0, bytes: new Uint8Array([1]) }]],
    [[{ size: 257, bytes: new Uint8Array([1]) }]],
    [[{ size: 32, bytes: new Uint8Array() }]],
  ])("rejects invalid ICO input", (images) => {
    expect(createPngIco(images)).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "output" },
    });
  });

  it.each(["image/png", "image/jpeg", "image/webp"] as const)(
    "creates the fixed package from detected %s content",
    async (mime) => {
      const close = vi.fn();
      const renderSquare = vi.fn(
        async (_image, size) =>
          new Blob([new Uint8Array([...signatures["image/png"], size])], {
            type: "image/png",
          }),
      );
      const result = await executeFaviconPackage(
        imageFile(mime),
        runtime({
          decode: vi.fn(async () => ({
            width: 1200,
            height: 600,
            source: {} as CanvasImageSource,
            close,
          })),
          renderSquare,
        }),
      );
      expect(result).toMatchObject({
        ok: true,
        value: {
          schemaVersion: 1,
          sourceMimeType: mime,
          sourceWidth: 1200,
          sourceHeight: 600,
          fileName: "favicon-package.zip",
          entries: [
            { fileName: "favicon.ico", format: "ICO" },
            { fileName: "favicon-16x16.png", width: 16, height: 16 },
            { fileName: "favicon-32x32.png", width: 32, height: 32 },
            { fileName: "apple-touch-icon.png", width: 180, height: 180 },
          ],
        },
      });
      if (!result.ok) return;
      expect(result.value.blob.type).toBe("application/zip");
      expect(result.value.previewBlob.type).toBe("image/png");
      expect(
        Object.keys(
          unzipSync(new Uint8Array(await result.value.blob.arrayBuffer())),
        ),
      ).toEqual(faviconPackageFiles);
      expect(renderSquare.mock.calls.map((call) => call[1])).toEqual([
        16, 32, 48, 180,
      ]);
      expect(close).toHaveBeenCalledOnce();
    },
  );

  it("rejects source, decode, render, PNG fallback, ZIP, and output failures", async () => {
    expect(
      await executeFaviconPackage(new File([], "empty.png"), runtime()),
    ).toMatchObject({ ok: false, error: { code: "EMPTY_INPUT" } });
    expect(
      await executeFaviconPackage(
        new File(
          [new Uint8Array(maximumRasterImageInputBytes + 1)],
          "large.png",
        ),
        runtime(),
      ),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
    expect(
      await executeFaviconPackage(
        imageFile(),
        runtime({ decode: vi.fn(async () => Promise.reject(new Error())) }),
      ),
    ).toMatchObject({ ok: false, error: { path: "file" } });
    expect(
      await executeFaviconPackage(
        imageFile(),
        runtime({
          decode: vi.fn(async () => ({
            width: 8193,
            height: 1,
            source: {} as CanvasImageSource,
            close: vi.fn(),
          })),
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
    expect(
      await executeFaviconPackage(
        imageFile(),
        runtime({
          renderSquare: vi.fn(async () => Promise.reject(new Error())),
        }),
      ),
    ).toMatchObject({ ok: false, error: { path: "worker" } });
    expect(
      await executeFaviconPackage(
        imageFile(),
        runtime({
          renderSquare: vi.fn(
            async () => new Blob(["jpeg"], { type: "image/jpeg" }),
          ),
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "UNSUPPORTED_VALUE" } });
    expect(
      await executeFaviconPackage(
        imageFile(),
        runtime({
          createZip: () => {
            throw new Error();
          },
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
    expect(
      await executeFaviconPackage(
        imageFile(),
        runtime({
          createZip: () => new Uint8Array(maximumImagePackageOutputBytes + 1),
        }),
      ),
    ).toMatchObject({ ok: false, error: { path: "output" } });
  });
});
