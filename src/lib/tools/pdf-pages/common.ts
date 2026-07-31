import type { PDFDocument } from "pdf-lib";

import type { ToolExecutionResult } from "@/lib/tools/types";

const pdfHeader = new TextEncoder().encode("%PDF-");

export type PdfFailureCode =
  "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR";

export function pdfFail(
  code: PdfFailureCode,
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

export function containsPdfHeader(bytes: Uint8Array) {
  for (let offset = 0; offset <= bytes.length - pdfHeader.length; offset += 1) {
    if (pdfHeader.every((byte, index) => bytes[offset + index] === byte))
      return true;
  }
  return false;
}

export function createPdfBlob(bytes: Uint8Array) {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type: "application/pdf" });
}

export function applyPdfOutputMetadata(document: PDFDocument) {
  document.setProducer("IT Tools");
  document.setCreator("IT Tools");
  document.setCreationDate(new Date(0));
  document.setModificationDate(new Date(0));
}
