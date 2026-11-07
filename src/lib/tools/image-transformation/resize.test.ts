import { describe, expect, it, vi } from "vitest";

import {
  maximumRasterImageInputBytes,
  maximumRasterImageOutputBytes,
  type ImageResizeOptions,
  type ImageResizeRuntime,
  type RasterImageMimeType,
} from "./types";
import { executeImageResize, resolveImageResizePlan } from "./resize";

const signatures: Record<RasterImageMimeType, number[]> = {
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/jpeg": [0xff, 0xd8, 0xff, 0xe0],
  "image/webp": [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50],
};

function imageFile(
  mime: RasterImageMimeType = "image/png",
  name = "private-世界.png",
) {
  return new File([new Uint8Array(signatures[mime])], name, { type: mime });
}

function options(
  overrides: Partial<ImageResizeOptions> = {},
): ImageResizeOptions {
  return {
    width: 800,
    height: 600,
    mode: "contain",
    outputFormat: "source",
    quality: 85,
    ...overrides,
  };
}

function runtime(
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
      async (_image, plan, mime) =>
        new Blob([`${plan.width}x${plan.height}`], { type: mime }),
    ),
    ...overrides,
  };
}

describe("image resize", () => {
  it("calculates exact and aspect-ratio-contained dimensions", () => {
    expect(
      resolveImageResizePlan(
        { width: 1600, height: 900 },
        options({ mode: "exact" }),
      ),
    ).toMatchObject({ ok: true, value: { width: 800, height: 600 } });
    expect(
      resolveImageResizePlan({ width: 1600, height: 900 }, options()),
    ).toMatchObject({ ok: true, value: { width: 800, height: 450 } });
    expect(
      resolveImageResizePlan(
        { width: 300, height: 600 },
        options({ width: 400, height: 200 }),
      ),
    ).toMatchObject({ ok: true, value: { width: 100, height: 200 } });
  });

  it.each([
    ["width", options({ width: 0 })],
    ["height", options({ height: 8193 })],
    ["mode", options({ mode: "crop" as "exact" })],
    ["outputFormat", options({ outputFormat: "gif" as "png" })],
    ["quality", options({ quality: 0 })],
  ] as const)("rejects invalid %s", (path, request) => {
    expect(
      resolveImageResizePlan({ width: 10, height: 10 }, request),
    ).toMatchObject({ ok: false, error: { path } });
  });

  it("rejects decoded dimension and pixel limits", () => {
    expect(
      resolveImageResizePlan({ width: 8193, height: 1 }, options()),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
    expect(
      resolveImageResizePlan({ width: 8000, height: 6000 }, options()),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
  });

  it.each([
    ["image/png", "png", "image/png"],
    ["image/jpeg", "jpg", "image/jpeg"],
    ["image/webp", "webp", "image/webp"],
  ] as const)(
    "resizes %s by detected content",
    async (mime, extension, output) => {
      const result = await executeImageResize(
        imageFile(mime),
        options(),
        runtime(),
      );
      expect(result).toMatchObject({
        ok: true,
        value: {
          schemaVersion: 1,
          sourceMimeType: mime,
          outputMimeType: output,
          sourceWidth: 1600,
          sourceHeight: 900,
          outputWidth: 800,
          outputHeight: 450,
          fileName: `resized-image.${extension}`,
        },
      });
      if (result.ok) expect(result.value.fileName).not.toContain("private");
    },
  );

  it("converts format, forwards quality, and closes decoded resources", async () => {
    const close = vi.fn();
    const render = vi.fn(
      async (_image, _plan, mime) => new Blob(["jpeg"], { type: mime }),
    );
    const result = await executeImageResize(
      imageFile(),
      options({ outputFormat: "jpeg", quality: 72 }),
      runtime({
        decode: vi.fn(async () => ({
          width: 1600,
          height: 900,
          source: {} as CanvasImageSource,
          close,
        })),
        render,
      }),
    );
    expect(result.ok && result.value.fileName).toBe("resized-image.jpg");
    expect(render).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ width: 800, height: 450 }),
      "image/jpeg",
      72,
    );
    expect(close).toHaveBeenCalledOnce();
  });

  it("rejects empty, oversized, unsupported, and undecodable files", async () => {
    expect(
      await executeImageResize(new File([], "empty.png"), options(), runtime()),
    ).toMatchObject({ ok: false, error: { code: "EMPTY_INPUT" } });
    expect(
      await executeImageResize(
        new File(
          [new Uint8Array(maximumRasterImageInputBytes + 1)],
          "large.png",
        ),
        options(),
        runtime(),
      ),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
    expect(
      await executeImageResize(
        new File(["not an image"], "fake.png", { type: "image/png" }),
        options(),
        runtime(),
      ),
    ).toMatchObject({ ok: false, error: { code: "UNSUPPORTED_VALUE" } });
    expect(
      await executeImageResize(
        imageFile(),
        options(),
        runtime({ decode: vi.fn(async () => Promise.reject(new Error())) }),
      ),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
  });

  it("rejects encoder failures, type fallback, and output limits", async () => {
    expect(
      await executeImageResize(
        imageFile(),
        options(),
        runtime({ render: vi.fn(async () => Promise.reject(new Error())) }),
      ),
    ).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
    expect(
      await executeImageResize(
        imageFile(),
        options({ outputFormat: "jpeg" }),
        runtime({
          render: vi.fn(async () => new Blob(["png"], { type: "image/png" })),
        }),
      ),
    ).toMatchObject({ ok: false, error: { path: "outputFormat" } });
    expect(
      await executeImageResize(
        imageFile(),
        options(),
        runtime({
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
