import { zipSync } from "fflate";

export async function readImagePackageBlob(blob: Blob) {
  return new Uint8Array(await blob.arrayBuffer());
}

export function createImagePackageZip(files: Record<string, Uint8Array>) {
  return zipSync(files, {
    level: 6,
    mtime: new Date(1980, 0, 1, 0, 0, 0),
  });
}

export function createStoredImagePackageZip(files: Record<string, Uint8Array>) {
  return zipSync(files, {
    level: 0,
    mtime: new Date(1980, 0, 1, 0, 0, 0),
  });
}

export function createImagePackageArchiveBlob(archive: Uint8Array) {
  const buffer = new ArrayBuffer(archive.byteLength);
  new Uint8Array(buffer).set(archive);
  return new Blob([buffer], { type: "application/zip" });
}
