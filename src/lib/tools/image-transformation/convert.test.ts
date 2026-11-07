import { describe, expect, it, vi } from "vitest";

import { executeImageConversion } from "./convert";
import {
  maximumRasterImageOutputBytes,
  type ImageConversionOptions,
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
  outputMime: RasterImageMimeType,
  overrides: Partial<ImageResizeRuntime> = {},
): ImageResizeRuntime {
  return {
    decode: vi.fn(async () => ({
      width: 640,
      height: 480,
      source: {} as CanvasImageSource,
      close: vi.fn(),
    })),
    render: vi.fn(async () => new Blob(["converted"], { type: outputMime })),
    ...overrides,
  };
}

function options(
  overrides: Partial<ImageConversionOptions> = {},
): ImageConversionOptions {
  return { outputFormat: "webp", quality: 82, ...overrides };
}

describe("image conversion", () => {
  it.each([
    ["image/png", "jpeg", "image/jpeg", "jpg"],
    ["image/jpeg", "webp", "image/webp", "webp"],
    ["image/webp", "png", "image/png", "png"],
  ] as const)(
    "converts %s to %s while preserving dimensions",
    async (source, format, output, extension) => {
      const render = vi.fn(
        async () => new Blob(["converted"], { type: output }),
      );
      const close = vi.fn();
      const result = await executeImageConversion(
        imageFile(source),
        options({ outputFormat: format, quality: 73 }),
        runtime(output, {
          decode: vi.fn(async () => ({
            width: 640,
            height: 480,
            source: {} as CanvasImageSource,
            close,
          })),
          render,
        }),
      );
      expect(result).toMatchObject({
        ok: true,
        value: {
          sourceMimeType: source,
          outputMimeType: output,
          width: 640,
          height: 480,
          inputBytes: signatures[source].length,
          fileName: `converted-image.${extension}`,
        },
      });
      expect(render).toHaveBeenCalledWith(
        expect.anything(),
        { width: 640, height: 480, mode: "exact" },
        output,
        73,
      );
      expect(close).toHaveBeenCalledOnce();
    },
  );

  it("rejects same-format, unsupported-format, and invalid-quality requests before decoding", async () => {
    const decode = vi.fn();
    const noDecode = runtime("image/png", { decode });
    expect(
      await executeImageConversion(
        imageFile(),
        options({ outputFormat: "png" }),
        noDecode,
      ),
    ).toMatchObject({ ok: false, error: { path: "outputFormat" } });
    expect(
      await executeImageConversion(
        imageFile(),
        options({ outputFormat: "gif" as "png" }),
        noDecode,
      ),
    ).toMatchObject({ ok: false, error: { code: "UNSUPPORTED_VALUE" } });
    expect(
      await executeImageConversion(
        imageFile(),
        options({ quality: 0 }),
        noDecode,
      ),
    ).toMatchObject({ ok: false, error: { path: "quality" } });
    expect(decode).not.toHaveBeenCalled();
  });

  it("rejects bad inputs and decoded resource limits", async () => {
    expect(
      await executeImageConversion(
        new File(["fake"], "fake.png", { type: "image/png" }),
        options(),
        runtime("image/webp"),
      ),
    ).toMatchObject({ ok: false, error: { code: "UNSUPPORTED_VALUE" } });
    expect(
      await executeImageConversion(
        imageFile(),
        options(),
        runtime("image/webp", {
          decode: vi.fn(async () => Promise.reject(new Error())),
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    expect(
      await executeImageConversion(
        imageFile(),
        options(),
        runtime("image/webp", {
          decode: vi.fn(async () => ({
            width: 8000,
            height: 6000,
            source: {} as CanvasImageSource,
            close: vi.fn(),
          })),
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
  });

  it("rejects encoder failures, format fallback, and output limits", async () => {
    expect(
      await executeImageConversion(
        imageFile(),
        options(),
        runtime("image/webp", {
          render: vi.fn(async () => Promise.reject(new Error())),
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
    expect(
      await executeImageConversion(
        imageFile(),
        options(),
        runtime("image/png"),
      ),
    ).toMatchObject({ ok: false, error: { path: "outputFormat" } });
    expect(
      await executeImageConversion(
        imageFile(),
        options(),
        runtime("image/webp", {
          render: vi.fn(
            async () =>
              new Blob([new Uint8Array(maximumRasterImageOutputBytes + 1)], {
                type: "image/webp",
              }),
          ),
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
  });
});
