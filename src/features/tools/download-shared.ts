export function downloadHref(href: string, fileName: string) {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = fileName;
  anchor.click();
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  downloadHref(url, fileName);
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function downloadParts(
  parts: BlobPart[],
  type: string,
  fileName: string,
) {
  downloadBlob(new Blob(parts, { type }), fileName);
}

export function downloadText(
  text: string,
  fileName: string,
  type = "text/plain;charset=utf-8",
) {
  downloadParts([text], type, fileName);
}

export function downloadBytes(
  bytes: Uint8Array<ArrayBufferLike>,
  fileName: string,
  type = "application/octet-stream",
) {
  downloadParts([new Uint8Array(bytes)], type, fileName);
}
