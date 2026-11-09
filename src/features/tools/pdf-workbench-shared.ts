import { downloadBlob } from "./download-shared";

export function downloadPdfBlob(blob: Blob, fileName: string) {
  downloadBlob(blob, fileName);
}
