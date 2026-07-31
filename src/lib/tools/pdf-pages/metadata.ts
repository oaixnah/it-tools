import { PDFDocument, PDFName } from "pdf-lib";

import type { ToolExecutionResult } from "@/lib/tools/types";
import { containsPdfHeader, pdfFail } from "./common";
import {
  maximumPdfFileBytes,
  maximumPdfOutputBytes,
  maximumPdfPages,
  type PdfMetadataInspectResult,
  type PdfMetadataInspectRuntime,
  type PdfMetadataReport,
} from "./types";

function validNullableText(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function validReport(report: PdfMetadataReport) {
  return (
    report?.schemaVersion === 1 &&
    Number.isInteger(report.pageCount) &&
    report.pageCount >= 1 &&
    [
      report.title,
      report.author,
      report.subject,
      report.keywords,
      report.creator,
      report.producer,
      report.creationDate,
      report.modificationDate,
    ].every(validNullableText) &&
    typeof report.hasXmpMetadata === "boolean"
  );
}

export async function executePdfMetadataInspect(
  file: File,
  runtime: PdfMetadataInspectRuntime,
): Promise<ToolExecutionResult<PdfMetadataInspectResult>> {
  if (!(file instanceof Blob) || file.size === 0)
    return pdfFail("EMPTY_INPUT", "Choose a non-empty PDF file.", "file");
  if (file.size > maximumPdfFileBytes)
    return pdfFail("LIMIT_EXCEEDED", "The PDF must not exceed 25 MiB.", "file");
  const prefix = new Uint8Array(await file.slice(0, 1_024).arrayBuffer());
  if (!containsPdfHeader(prefix))
    return pdfFail(
      "INVALID_INPUT",
      "The selected file does not contain a PDF header.",
      "file",
    );

  let report: PdfMetadataReport;
  try {
    report = await runtime.inspect(new Uint8Array(await file.arrayBuffer()));
  } catch {
    return pdfFail(
      "INVALID_INPUT",
      "The PDF is malformed, encrypted, or uses an unsupported structure.",
      "file",
    );
  }
  if (!validReport(report))
    return pdfFail(
      "INTERNAL_ERROR",
      "The PDF metadata inspector returned an invalid report.",
      "worker",
    );
  if (report.pageCount > maximumPdfPages)
    return pdfFail(
      "LIMIT_EXCEEDED",
      "The PDF must not exceed 2,000 pages.",
      "file",
    );
  const reportJson = `${JSON.stringify(report, null, 2)}\n`;
  const outputBytes = new TextEncoder().encode(reportJson).byteLength;
  if (outputBytes > maximumPdfOutputBytes)
    return pdfFail(
      "LIMIT_EXCEEDED",
      "The metadata report exceeds the 100 MiB output limit.",
      "output",
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      report,
      reportJson,
      inputBytes: file.size,
      outputBytes,
      fileName: "pdf-metadata-report.json",
    },
  };
}

function isoDate(value: Date | undefined) {
  return value ? value.toISOString() : null;
}

export const browserPdfMetadataInspectRuntime: PdfMetadataInspectRuntime = {
  async inspect(sourceBytes) {
    const document = await PDFDocument.load(sourceBytes, {
      ignoreEncryption: false,
      updateMetadata: false,
    });
    return {
      schemaVersion: 1,
      pageCount: document.getPageCount(),
      title: document.getTitle() ?? null,
      author: document.getAuthor() ?? null,
      subject: document.getSubject() ?? null,
      keywords: document.getKeywords() ?? null,
      creator: document.getCreator() ?? null,
      producer: document.getProducer() ?? null,
      creationDate: isoDate(document.getCreationDate()),
      modificationDate: isoDate(document.getModificationDate()),
      hasXmpMetadata: document.catalog.has(PDFName.of("Metadata")),
    };
  },
};
