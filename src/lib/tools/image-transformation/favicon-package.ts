import { zipSync } from "fflate";

import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  maximumImagePackageOutputBytes,
  type DecodedRasterImage,
  type FaviconPackageEntry,
  type FaviconPackageResult,
  type FaviconPackageRuntime,
} from "./types";
import {
  imageTransformationFailure,
  inspectRasterImageFile,
  validateDecodedRasterImage,
} from "./resize";

export const faviconPackageFiles = [
  "favicon.ico",
  "favicon-16x16.png",
  "favicon-32x32.png",
  "apple-touch-icon.png",
] as const;

const icoSizes = [16, 32, 48] as const;
const pngSizes = [16, 32, 180] as const;

function writeUint16(view: DataView, offset: number, value: number) {
  view.setUint16(offset, value, true);
}

function writeUint32(view: DataView, offset: number, value: number) {
  view.setUint32(offset, value, true);
}

export function createPngIco(
  images: ReadonlyArray<{ size: number; bytes: Uint8Array }>,
): ToolExecutionResult<Uint8Array> {
  if (
    images.length === 0 ||
    images.length > 256 ||
    images.some(
      (image) =>
        !Number.isInteger(image.size) ||
        image.size < 1 ||
        image.size > 256 ||
        image.bytes.byteLength === 0,
    )
  )
    return imageTransformationFailure(
      "INVALID_INPUT",
      "ICO entries must contain 1–256 pixel PNG images.",
      "output",
    );

  const directoryBytes = 6 + images.length * 16;
  const totalBytes =
    directoryBytes +
    images.reduce((total, image) => total + image.bytes.length, 0);
  const output = new Uint8Array(totalBytes);
  const view = new DataView(output.buffer);
  writeUint16(view, 0, 0);
  writeUint16(view, 2, 1);
  writeUint16(view, 4, images.length);

  let dataOffset = directoryBytes;
  images.forEach((image, index) => {
    const entryOffset = 6 + index * 16;
    output[entryOffset] = image.size === 256 ? 0 : image.size;
    output[entryOffset + 1] = image.size === 256 ? 0 : image.size;
    output[entryOffset + 2] = 0;
    output[entryOffset + 3] = 0;
    writeUint16(view, entryOffset + 4, 1);
    writeUint16(view, entryOffset + 6, 32);
    writeUint32(view, entryOffset + 8, image.bytes.length);
    writeUint32(view, entryOffset + 12, dataOffset);
    output.set(image.bytes, dataOffset);
    dataOffset += image.bytes.length;
  });
  return { ok: true, value: output };
}

export async function readImagePackageBlob(blob: Blob) {
  return new Uint8Array(await blob.arrayBuffer());
}

export function createImagePackageZip(files: Record<string, Uint8Array>) {
  return zipSync(files, {
    level: 6,
    mtime: new Date(1980, 0, 1, 0, 0, 0),
  });
}

export async function executeFaviconPackage(
  file: File,
  runtime: FaviconPackageRuntime,
): Promise<ToolExecutionResult<FaviconPackageResult>> {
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

    const rendered = new Map<number, Blob>();
    try {
      for (const size of new Set([...icoSizes, ...pngSizes])) {
        const blob = await runtime.renderSquare(image, size);
        if (blob.size === 0 || blob.type !== "image/png")
          return imageTransformationFailure(
            "UNSUPPORTED_VALUE",
            "The browser did not produce a PNG favicon image.",
            "output",
          );
        rendered.set(size, blob);
      }
    } catch {
      return imageTransformationFailure(
        "INTERNAL_ERROR",
        "The browser could not render the favicon package.",
        "worker",
      );
    }

    const ico = createPngIco(
      await Promise.all(
        icoSizes.map(async (size) => ({
          size,
          bytes: await readImagePackageBlob(rendered.get(size)!),
        })),
      ),
    );
    if (!ico.ok) return ico;

    const files = {
      "favicon.ico": ico.value,
      "favicon-16x16.png": await readImagePackageBlob(rendered.get(16)!),
      "favicon-32x32.png": await readImagePackageBlob(rendered.get(32)!),
      "apple-touch-icon.png": await readImagePackageBlob(rendered.get(180)!),
    };
    let archive: Uint8Array;
    try {
      archive = runtime.createZip(files);
    } catch {
      return imageTransformationFailure(
        "INTERNAL_ERROR",
        "The favicon ZIP package could not be created.",
        "worker",
      );
    }
    if (
      archive.byteLength === 0 ||
      archive.byteLength > maximumImagePackageOutputBytes
    )
      return imageTransformationFailure(
        "LIMIT_EXCEEDED",
        "The favicon ZIP package exceeds the 32 MiB output limit.",
        "output",
      );

    const archiveBuffer = new ArrayBuffer(archive.byteLength);
    new Uint8Array(archiveBuffer).set(archive);

    const entries: FaviconPackageEntry[] = [
      {
        fileName: "favicon.ico",
        width: null,
        height: null,
        bytes: files["favicon.ico"].byteLength,
        format: "ICO",
      },
      ...pngSizes.map((size) => ({
        fileName:
          size === 180
            ? "apple-touch-icon.png"
            : (`favicon-${size}x${size}.png` as const),
        width: size,
        height: size,
        bytes:
          files[
            size === 180
              ? "apple-touch-icon.png"
              : (`favicon-${size}x${size}.png` as keyof typeof files)
          ].byteLength,
        format: "PNG" as const,
      })),
    ];
    return {
      ok: true,
      value: {
        schemaVersion: 1,
        blob: new Blob([archiveBuffer], { type: "application/zip" }),
        previewBlob: rendered.get(180)!,
        sourceMimeType: sourceMime.value,
        sourceWidth: image.width,
        sourceHeight: image.height,
        entries,
        outputBytes: archive.byteLength,
        fileName: "favicon-package.zip",
      },
    };
  } finally {
    image.close();
  }
}

export const browserFaviconPackageRuntime: FaviconPackageRuntime = {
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
  async renderSquare(image, size) {
    const canvas = new OffscreenCanvas(size, size);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("2D canvas is unavailable.");
    const scale = Math.min(size / image.width, size / image.height);
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    context.clearRect(0, 0, size, size);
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
