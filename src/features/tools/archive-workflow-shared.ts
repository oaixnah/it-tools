import { downloadBlob } from "./download-shared";

export function downloadArchiveBlob(blob: Blob, fileName: string) {
  downloadBlob(blob, fileName);
}
