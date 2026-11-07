import { describe, expect, it, vi } from "vitest";

import { executeImageCompression } from "./compress";
import {
  maximumRasterImageInputBytes,
  maximumRasterImageOutputBytes,
  type ImageCompressionOptions,
  type ImageResizeRuntime,
  type RasterImageMimeType,
} from "./types";

const signatures: Record<RasterImageMimeType, number[]> = {
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/jpeg": [0xff, 0xd8, 0xff, 0xe0],
  "image/webp": [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50],
};

function imageFile(mime: RasterImageMimeType = "image/png") {
  return new File([new Uint8Array(signatures[mime])], "private-世界.image", {
    type: "application/octet-stream",
  });
}

function runtime(
  mime: RasterImageMimeType = "image/png",
  bytes = 4,
  overrides: Partial<ImageResizeRuntime> = {},
): ImageResizeRuntime {
  return {
    decode: vi.fn(async () => ({
      width: 1600,
      height: 900,
      source: {} as CanvasImageSource,
      close: vi.fn(),
    })),
    render: vi.fn(
      async () => new Blob([new Uint8Array(bytes)], { type: mime }),
    ),
    ...overrides,
  };
}

const options = (quality = 80): ImageCompressionOptions => ({ quality });

describe("image compression", () => {
  it.each([
    ["image/png", "png"],
    ["image/jpeg", "jpg"],
    ["image/webp", "webp"],
  ] as const)("preserves %s dimensions and format", async (mime, extension) => {
    const render = vi.fn(
      async () => new Blob([new Uint8Array(2)], { type: mime }),
    );
    const close = vi.fn();
    const result = await executeImageCompression(
      imageFile(mime),
      options(72),
      runtime(mime, 2, {
        decode: vi.fn(async () => ({
          width: 1600,
          height: 900,
          source: {} as CanvasImageSource,
          close,
        })),
        render,
      }),
    );

    expect(result).toMatchObject({
      ok: true,
      value: {
        schemaVersion: 1,
        mimeType: mime,
        width: 1600,
        height: 900,
        outputBytes: 2,
        fileName: `compressed-image.${extension}`,
      },
    });
    expect(render).toHaveBeenCalledWith(
      expect.anything(),
      { width: 1600, height: 900, mode: "exact" },
      mime,
      72,
    );
    expect(close).toHaveBeenCalledOnce();
    if (result.ok) expect(result.value.fileName).not.toContain("private");
  });

  it("reports smaller, larger, and unchanged output without promising savings", async () => {
    const input = imageFile("image/png");
    const smaller = await executeImageCompression(
      input,
      options(),
      runtime("image/png", 4),
    );
    expect(smaller).toMatchObject({
      ok: true,
      value: {
        inputBytes: 8,
        outputBytes: 4,
        sizeChangeBytes: -4,
        sizeChangePercent: -50,
      },
    });
    const larger = await executeImageCompression(
      input,
      options(),
      runtime("image/png", 12),
    );
    expect(larger).toMatchObject({
      ok: true,
      value: { sizeChangeBytes: 4, sizeChangePercent: 50 },
    });
    const unchanged = await executeImageCompression(
      input,
      options(),
      runtime("image/png", 8),
    );
    expect(unchanged).toMatchObject({
      ok: true,
      value: { sizeChangeBytes: 0, sizeChangePercent: 0 },
    });
  });

  it("rejects invalid quality before decoding", async () => {
    const decode = vi.fn();
    expect(
      await executeImageCompression(
        imageFile(),
        options(101),
        runtime("image/png", 4, { decode }),
      ),
    ).toMatchObject({ ok: false, error: { path: "quality" } });
    expect(decode).not.toHaveBeenCalled();
  });

  it("rejects empty, oversized, unsupported, and undecodable inputs", async () => {
    expect(
      await executeImageCompression(
        new File([], "empty.png"),
        options(),
        runtime(),
      ),
    ).toMatchObject({ ok: false, error: { code: "EMPTY_INPUT" } });
    expect(
      await executeImageCompression(
        new File(
          [new Uint8Array(maximumRasterImageInputBytes + 1)],
          "large.png",
        ),
        options(),
        runtime(),
      ),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
    expect(
      await executeImageCompression(
        new File(["not an image"], "fake.png", { type: "image/png" }),
        options(),
        runtime(),
      ),
    ).toMatchObject({ ok: false, error: { code: "UNSUPPORTED_VALUE" } });
    expect(
      await executeImageCompression(
        imageFile(),
        options(),
        runtime("image/png", 4, {
          decode: vi.fn(async () => Promise.reject(new Error())),
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
  });

  it("rejects decoded limits, encoder failures, type fallback, and output limits", async () => {
    expect(
      await executeImageCompression(
        imageFile(),
        options(),
        runtime("image/png", 4, {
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
      await executeImageCompression(
        imageFile(),
        options(),
        runtime("image/png", 4, {
          render: vi.fn(async () => Promise.reject(new Error())),
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
    expect(
      await executeImageCompression(
        imageFile(),
        options(),
        runtime("image/jpeg", 4),
      ),
    ).toMatchObject({ ok: false, error: { path: "output" } });
    expect(
      await executeImageCompression(
        imageFile(),
        options(),
        runtime("image/png", maximumRasterImageOutputBytes + 1),
      ),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
  });
});
