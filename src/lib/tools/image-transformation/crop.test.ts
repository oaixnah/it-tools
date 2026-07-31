import { describe, expect, it, vi } from "vitest";

import { executeImageCrop, resolveImageCropPlan } from "./crop";
import {
  maximumRasterImageOutputBytes,
  type ImageCropOptions,
  type ImageCropRuntime,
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

function options(overrides: Partial<ImageCropOptions> = {}): ImageCropOptions {
  return {
    x: 100,
    y: 50,
    width: 600,
    height: 400,
    rotation: 0,
    outputFormat: "source",
    quality: 85,
    ...overrides,
  };
}

function runtime(
  outputMime: RasterImageMimeType = "image/png",
  overrides: Partial<ImageCropRuntime> = {},
): ImageCropRuntime {
  return {
    decode: vi.fn(async () => ({
      width: 1600,
      height: 900,
      source: {} as CanvasImageSource,
      close: vi.fn(),
    })),
    render: vi.fn(async () => new Blob(["cropped"], { type: outputMime })),
    ...overrides,
  };
}

describe("image crop and rotate", () => {
  it.each([
    [0, 600, 400],
    [90, 400, 600],
    [180, 600, 400],
    [270, 400, 600],
  ] as const)(
    "resolves %d degree output dimensions",
    (rotation, width, height) => {
      expect(
        resolveImageCropPlan(
          { width: 1600, height: 900 },
          options({ rotation }),
        ),
      ).toMatchObject({
        ok: true,
        value: { rotation, outputWidth: width, outputHeight: height },
      });
    },
  );

  it.each([
    ["x", options({ x: -1 })],
    ["y", options({ y: 0.5 })],
    ["width", options({ width: 0 })],
    ["height", options({ height: 8193 })],
    ["width", options({ x: 1200, width: 600 })],
    ["height", options({ y: 700, height: 400 })],
    ["rotation", options({ rotation: 45 as 90 })],
    ["outputFormat", options({ outputFormat: "gif" as "png" })],
    ["quality", options({ quality: 101 })],
  ] as const)("rejects invalid %s", (path, request) => {
    expect(
      resolveImageCropPlan({ width: 1600, height: 900 }, request),
    ).toMatchObject({ ok: false, error: { path } });
  });

  it("rejects decoded image resource limits", () => {
    expect(
      resolveImageCropPlan({ width: 8193, height: 1 }, options()),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
    expect(
      resolveImageCropPlan({ width: 8000, height: 6000 }, options()),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
  });

  it.each([
    ["image/png", "source", "image/png", "png"],
    ["image/jpeg", "webp", "image/webp", "webp"],
    ["image/webp", "jpeg", "image/jpeg", "jpg"],
  ] as const)(
    "crops %s to %s with a fixed name",
    async (source, format, output, extension) => {
      const render = vi.fn(async () => new Blob(["cropped"], { type: output }));
      const close = vi.fn();
      const result = await executeImageCrop(
        imageFile(source),
        options({ outputFormat: format, rotation: 90, quality: 71 }),
        runtime(output, {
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
          sourceMimeType: source,
          outputMimeType: output,
          sourceWidth: 1600,
          sourceHeight: 900,
          crop: { x: 100, y: 50, width: 600, height: 400 },
          rotation: 90,
          outputWidth: 400,
          outputHeight: 600,
          fileName: `cropped-image.${extension}`,
        },
      });
      expect(render).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          x: 100,
          y: 50,
          width: 600,
          height: 400,
          rotation: 90,
        }),
        output,
        71,
      );
      expect(close).toHaveBeenCalledOnce();
    },
  );

  it("rejects unsupported input, decode failures, encoder failures, fallback, and output limits", async () => {
    expect(
      await executeImageCrop(
        new File(["fake"], "fake.png", { type: "image/png" }),
        options(),
        runtime(),
      ),
    ).toMatchObject({ ok: false, error: { code: "UNSUPPORTED_VALUE" } });
    expect(
      await executeImageCrop(
        imageFile(),
        options(),
        runtime("image/png", {
          decode: vi.fn(async () => Promise.reject(new Error())),
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    expect(
      await executeImageCrop(
        imageFile(),
        options(),
        runtime("image/png", {
          render: vi.fn(async () => Promise.reject(new Error())),
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
    expect(
      await executeImageCrop(imageFile(), options(), runtime("image/jpeg")),
    ).toMatchObject({ ok: false, error: { path: "outputFormat" } });
    expect(
      await executeImageCrop(
        imageFile(),
        options(),
        runtime("image/png", {
          render: vi.fn(
            async () =>
              new Blob([new Uint8Array(maximumRasterImageOutputBytes + 1)], {
                type: "image/png",
              }),
          ),
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
  });
});
