import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  maximumImagePackageOutputBytes,
  type DecodedRasterImage,
  type PwaIconPackageEntry,
  type PwaIconPackageOptions,
  type PwaIconPackageResult,
  type PwaIconPackageRuntime,
} from "./types";
import { createImagePackageZip, readImagePackageBlob } from "./favicon-package";
import {
  imageTransformationFailure,
  inspectRasterImageFile,
  validateDecodedRasterImage,
} from "./resize";

export const pwaIconPackageFiles = [
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
] as const;

export const maskableIconSize = 512;
export const maskableSafeZoneDiameter = Math.round(maskableIconSize * 0.8);
export const maskableArtworkBox = Math.floor(
  maskableSafeZoneDiameter / Math.SQRT2,
);

const opaqueHexColor = /^#[0-9A-Fa-f]{6}$/u;

export function normalizePwaIconPackageOptions(
  options: PwaIconPackageOptions,
): ToolExecutionResult<PwaIconPackageOptions> {
  if (!options || !opaqueHexColor.test(options.backgroundColor))
    return imageTransformationFailure(
      "INVALID_INPUT",
      "Maskable background must be an opaque six-digit HEX color.",
      "backgroundColor",
    );
  return {
    ok: true,
    value: { backgroundColor: options.backgroundColor.toUpperCase() },
  };
}

export async function executePwaIconPackage(
  file: File,
  options: PwaIconPackageOptions,
  runtime: PwaIconPackageRuntime,
): Promise<ToolExecutionResult<PwaIconPackageResult>> {
  const normalizedOptions = normalizePwaIconPackageOptions(options);
  if (!normalizedOptions.ok) return normalizedOptions;
  const sourceMime = await inspectRasterImageFile(file);
  if (!sourceMime.ok) return sourceMime;

  let image: DecodedRasterImage;
  try {
    image = await runtime.decode(file);
  } catch {
    return imageTransformationFailure(
      "INVALID_INPUT",
      "The image could not be decoded safely.",
      "file",
    );
  }

  try {
    const dimensions = validateDecodedRasterImage(image);
    if (!dimensions.ok) return dimensions;

    let icon192: Blob;
    let icon512: Blob;
    let maskable: Blob;
    try {
      [icon192, icon512, maskable] = await Promise.all([
        runtime.render(
          image,
          192,
          "any",
          normalizedOptions.value.backgroundColor,
          192,
        ),
        runtime.render(
          image,
          512,
          "any",
          normalizedOptions.value.backgroundColor,
          512,
        ),
        runtime.render(
          image,
          512,
          "maskable",
          normalizedOptions.value.backgroundColor,
          maskableArtworkBox,
        ),
      ]);
    } catch {
      return imageTransformationFailure(
        "INTERNAL_ERROR",
        "The browser could not render the PWA icon package.",
        "worker",
      );
    }
    if (
      [icon192, icon512, maskable].some(
        (blob) => blob.size === 0 || blob.type !== "image/png",
      )
    )
      return imageTransformationFailure(
        "UNSUPPORTED_VALUE",
        "The browser did not produce the required PNG icons.",
        "output",
      );

    const files = {
      "icon-192.png": await readImagePackageBlob(icon192),
      "icon-512.png": await readImagePackageBlob(icon512),
      "icon-maskable-512.png": await readImagePackageBlob(maskable),
    };
    let archive: Uint8Array;
    try {
      archive = runtime.createZip(files);
    } catch {
      return imageTransformationFailure(
        "INTERNAL_ERROR",
        "The PWA icon ZIP package could not be created.",
        "worker",
      );
    }
    if (
      archive.byteLength === 0 ||
      archive.byteLength > maximumImagePackageOutputBytes
    )
      return imageTransformationFailure(
        "LIMIT_EXCEEDED",
        "The PWA icon ZIP package exceeds the 32 MiB output limit.",
        "output",
      );

    const archiveBuffer = new ArrayBuffer(archive.byteLength);
    new Uint8Array(archiveBuffer).set(archive);
    const entries: PwaIconPackageEntry[] = [
      {
        fileName: "icon-192.png",
        width: 192,
        height: 192,
        purpose: "any",
        bytes: files["icon-192.png"].byteLength,
      },
      {
        fileName: "icon-512.png",
        width: 512,
        height: 512,
        purpose: "any",
        bytes: files["icon-512.png"].byteLength,
      },
      {
        fileName: "icon-maskable-512.png",
        width: 512,
        height: 512,
        purpose: "maskable",
        bytes: files["icon-maskable-512.png"].byteLength,
      },
    ];
    return {
      ok: true,
      value: {
        schemaVersion: 1,
        blob: new Blob([archiveBuffer], { type: "application/zip" }),
        previewBlob: maskable,
        sourceMimeType: sourceMime.value,
        sourceWidth: image.width,
        sourceHeight: image.height,
        backgroundColor: normalizedOptions.value.backgroundColor,
        maskableSafeZoneDiameter,
        maskableArtworkBox,
        entries,
        outputBytes: archive.byteLength,
        fileName: "pwa-icon-package.zip",
      },
    };
  } finally {
    image.close();
  }
}

export const browserPwaIconPackageRuntime: PwaIconPackageRuntime = {
  async decode(file) {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    return {
      width: bitmap.width,
      height: bitmap.height,
      source: bitmap,
      close: () => bitmap.close(),
    };
  },
  async render(image, size, purpose, backgroundColor, artworkBox) {
    const canvas = new OffscreenCanvas(size, size);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("2D canvas is unavailable.");
    if (purpose === "maskable") {
      context.fillStyle = backgroundColor;
      context.fillRect(0, 0, size, size);
    } else {
      context.clearRect(0, 0, size, size);
    }
    const scale = Math.min(artworkBox / image.width, artworkBox / image.height);
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(
      image.source,
      Math.floor((size - width) / 2),
      Math.floor((size - height) / 2),
      width,
      height,
    );
    return canvas.convertToBlob({ type: "image/png" });
  },
  createZip: createImagePackageZip,
};
