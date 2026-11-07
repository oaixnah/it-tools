import type { PDFDocument } from "pdf-lib";

import type { ToolExecutionResult } from "@/lib/tools/types";
import { maximumPdfFileBytes, maximumPdfOutputBytes } from "./types";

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

export function validateSinglePdfFile(file: File): ToolExecutionResult<Blob> {
  if (!(file instanceof Blob) || file.size === 0)
    return pdfFail("EMPTY_INPUT", "Choose a non-empty PDF file.", "file");
  if (file.size > maximumPdfFileBytes)
    return pdfFail("LIMIT_EXCEEDED", "The PDF must not exceed 25 MiB.", "file");
  return { ok: true, value: file };
}

export async function readPdfFileBytes(
  file: Blob,
): Promise<ToolExecutionResult<Uint8Array>> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!containsPdfHeader(bytes.subarray(0, 1_024)))
    return pdfFail(
      "INVALID_INPUT",
      "The selected file does not contain a PDF header.",
      "file",
    );
  return { ok: true, value: bytes };
}

export function validatePdfBinaryOutput(
  bytes: Uint8Array,
  limitMessage: string,
): ToolExecutionResult<Uint8Array> {
  if (bytes.byteLength === 0 || bytes.byteLength > maximumPdfOutputBytes)
    return pdfFail("LIMIT_EXCEEDED", limitMessage, "output");
  return { ok: true, value: bytes };
}

export function applyPdfOutputMetadata(document: PDFDocument) {
  document.setProducer("IT Tools");
  document.setCreator("IT Tools");
  document.setCreationDate(new Date(0));
  document.setModificationDate(new Date(0));
}
