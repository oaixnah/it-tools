import { unzipSync, zipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";

import {
  maximumImagePackageOutputBytes,
  type PwaIconPackageOptions,
  type PwaIconPackageRuntime,
} from "./types";
import {
  executePwaIconPackage,
  maskableArtworkBox,
  maskableSafeZoneDiameter,
  normalizePwaIconPackageOptions,
  pwaIconPackageFiles,
} from "./pwa-icon-package";

const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function imageFile() {
  return new File([new Uint8Array(pngSignature)], "private-app-icon.png", {
    type: "image/png",
  });
}

function options(
  patch: Partial<PwaIconPackageOptions> = {},
): PwaIconPackageOptions {
  return { backgroundColor: "#336699", ...patch };
}

function runtime(
  overrides: Partial<PwaIconPackageRuntime> = {},
): PwaIconPackageRuntime {
  return {
    decode: vi.fn(async () => ({
      width: 800,
      height: 600,
      source: {} as CanvasImageSource,
      close: vi.fn(),
    })),
    render: vi.fn(
      async (_image, size, purpose) =>
        new Blob(
          [
            new Uint8Array([
              ...pngSignature,
              size === 192 ? 192 : 0,
              purpose.length,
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

describe("PWA icon package", () => {
  it("normalizes an opaque background and rejects unsupported colors", () => {
    expect(normalizePwaIconPackageOptions(options())).toEqual({
      ok: true,
      value: { backgroundColor: "#336699" },
    });
    expect(
      normalizePwaIconPackageOptions(options({ backgroundColor: "#abcdef" })),
    ).toEqual({
      ok: true,
      value: { backgroundColor: "#ABCDEF" },
    });
    for (const backgroundColor of ["#fff", "transparent", "#11223344", ""]) {
      expect(
        normalizePwaIconPackageOptions(options({ backgroundColor })),
      ).toMatchObject({ ok: false, error: { path: "backgroundColor" } });
    }
  });

  it("derives an artwork box fully inside the 80% maskable safe circle", () => {
    expect(maskableSafeZoneDiameter).toBe(410);
    expect(maskableArtworkBox).toBe(289);
    expect(maskableArtworkBox * Math.SQRT2).toBeLessThanOrEqual(
      maskableSafeZoneDiameter,
    );
  });

  it("creates the fixed any and maskable icon ZIP", async () => {
    const close = vi.fn();
    const render = vi.fn(
      async (_image, size, purpose) =>
        new Blob(
          [new Uint8Array([...pngSignature, purpose === "any" ? 1 : 2])],
          {
            type: "image/png",
          },
        ),
    );
    const result = await executePwaIconPackage(
      imageFile(),
      options({ backgroundColor: "#abcdef" }),
      runtime({
        decode: vi.fn(async () => ({
          width: 800,
          height: 600,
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
        sourceMimeType: "image/png",
        sourceWidth: 800,
        sourceHeight: 600,
        backgroundColor: "#ABCDEF",
        maskableSafeZoneDiameter: 410,
        maskableArtworkBox: 289,
        fileName: "pwa-icon-package.zip",
        entries: [
          { fileName: "icon-192.png", purpose: "any", width: 192 },
          { fileName: "icon-512.png", purpose: "any", width: 512 },
          {
            fileName: "icon-maskable-512.png",
            purpose: "maskable",
            width: 512,
          },
        ],
      },
    });
    if (!result.ok) return;
    expect(
      Object.keys(
        unzipSync(new Uint8Array(await result.value.blob.arrayBuffer())),
      ),
    ).toEqual(pwaIconPackageFiles);
    expect(result.value.previewBlob.type).toBe("image/png");
    expect(render.mock.calls.map((call) => call.slice(1))).toEqual([
      [192, "any", "#ABCDEF", 192],
      [512, "any", "#ABCDEF", 512],
      [512, "maskable", "#ABCDEF", 289],
    ]);
    expect(close).toHaveBeenCalledOnce();
  });

  it("rejects decode, decoded limits, PNG fallback, render, ZIP, and output failures", async () => {
    expect(
      await executePwaIconPackage(
        imageFile(),
        options(),
        runtime({ decode: vi.fn(async () => Promise.reject(new Error())) }),
      ),
    ).toMatchObject({ ok: false, error: { path: "file" } });
    expect(
      await executePwaIconPackage(
        imageFile(),
        options(),
        runtime({
          decode: vi.fn(async () => ({
            width: 8000,
            height: 6000,
            source: {} as CanvasImageSource,
            close: vi.fn(),
          })),
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
    expect(
      await executePwaIconPackage(
        imageFile(),
        options(),
        runtime({ render: vi.fn(async () => Promise.reject(new Error())) }),
      ),
    ).toMatchObject({ ok: false, error: { path: "worker" } });
    expect(
      await executePwaIconPackage(
        imageFile(),
        options(),
        runtime({
          render: vi.fn(async () => new Blob(["jpeg"], { type: "image/jpeg" })),
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "UNSUPPORTED_VALUE" } });
    expect(
      await executePwaIconPackage(
        imageFile(),
        options(),
        runtime({
          createZip: () => {
            throw new Error();
          },
        }),
      ),
    ).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
    expect(
      await executePwaIconPackage(
        imageFile(),
        options(),
        runtime({
          createZip: () => new Uint8Array(maximumImagePackageOutputBytes + 1),
        }),
      ),
    ).toMatchObject({ ok: false, error: { path: "output" } });
  });
});
