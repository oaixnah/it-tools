import { PDFDocument } from "pdf-lib";

import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  maximumPdfFileBytes,
  maximumPdfFiles,
  maximumPdfOutputBytes,
  maximumPdfPages,
  maximumPdfTotalInputBytes,
  type PdfMergeResult,
  type PdfMergeRuntime,
} from "./types";

const pdfHeader = new TextEncoder().encode("%PDF-");
const pageLimitMarker = "PDF_PAGE_LIMIT_EXCEEDED";

function fail(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function includesHeader(bytes: Uint8Array) {
  for (let offset = 0; offset <= bytes.length - pdfHeader.length; offset += 1) {
    if (pdfHeader.every((byte, index) => bytes[offset + index] === byte))
      return true;
  }
  return false;
}

function createPdfBlob(bytes: Uint8Array) {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type: "application/pdf" });
}

export async function executePdfMerge(
  files: readonly File[],
  runtime: PdfMergeRuntime,
): Promise<ToolExecutionResult<PdfMergeResult>> {
  if (!Array.isArray(files) || files.length === 0)
    return fail("EMPTY_INPUT", "Choose at least one PDF file.", "files");
  if (files.length < 2)
    return fail("INVALID_INPUT", "Choose at least two PDF files.", "files");
  if (files.length > maximumPdfFiles)
    return fail(
      "LIMIT_EXCEEDED",
      `Choose no more than ${maximumPdfFiles} PDF files.`,
      "files",
    );

  let totalBytes = 0;
  for (const [index, file] of files.entries()) {
    if (!(file instanceof Blob) || file.size === 0)
      return fail(
        "EMPTY_INPUT",
        "PDF files cannot be empty.",
        `files.${index}`,
      );
    if (file.size > maximumPdfFileBytes)
      return fail(
        "LIMIT_EXCEEDED",
        "Each PDF must not exceed 25 MiB.",
        `files.${index}`,
      );
    totalBytes += file.size;
    if (totalBytes > maximumPdfTotalInputBytes)
      return fail(
        "LIMIT_EXCEEDED",
        "The selected PDFs exceed the 75 MiB total input limit.",
        "files",
      );
  }

  const sources: Uint8Array[] = [];
  for (const [index, file] of files.entries()) {
    const prefix = new Uint8Array(await file.slice(0, 1_024).arrayBuffer());
    if (!includesHeader(prefix))
      return fail(
        "INVALID_INPUT",
        "The selected file does not contain a PDF header.",
        `files.${index}`,
      );
    sources.push(new Uint8Array(await file.arrayBuffer()));
  }

  let merged;
  try {
    merged = await runtime.merge(sources, maximumPdfPages);
  } catch (error) {
    if (error instanceof Error && error.message === pageLimitMarker)
      return fail(
        "LIMIT_EXCEEDED",
        `The selected PDFs exceed the ${maximumPdfPages.toLocaleString("en-US")}-page limit.`,
        "pages",
      );
    return fail(
      "INVALID_INPUT",
      "A PDF is malformed, encrypted, or uses an unsupported structure.",
      "files",
    );
  }

  const pageCount = merged.pageCounts.reduce((sum, count) => sum + count, 0);
  if (
    merged.pageCounts.length !== files.length ||
    merged.pageCounts.some((count) => !Number.isInteger(count) || count < 1) ||
    pageCount < 1
  )
    return fail(
      "INTERNAL_ERROR",
      "The PDF merger returned invalid page counts.",
      "worker",
    );
  if (pageCount > maximumPdfPages)
    return fail(
      "LIMIT_EXCEEDED",
      `The selected PDFs exceed the ${maximumPdfPages.toLocaleString("en-US")}-page limit.`,
      "pages",
    );
  if (
    merged.bytes.byteLength === 0 ||
    merged.bytes.byteLength > maximumPdfOutputBytes
  )
    return fail(
      "LIMIT_EXCEEDED",
      "The merged PDF exceeds the 100 MiB output limit.",
      "output",
    );

  return {
    ok: true,
    value: {
      schemaVersion: 1,
      blob: createPdfBlob(merged.bytes),
      sourceFileCount: files.length,
      pageCount,
      outputBytes: merged.bytes.byteLength,
      fileName: "merged.pdf",
    },
  };
}

export const browserPdfMergeRuntime: PdfMergeRuntime = {
  async merge(sources, maximumPages) {
    const output = await PDFDocument.create();
    const pageCounts: number[] = [];
    let pageCount = 0;
    for (const sourceBytes of sources) {
      const source = await PDFDocument.load(sourceBytes, {
        ignoreEncryption: false,
        updateMetadata: false,
      });
      const count = source.getPageCount();
      if (count < 1) throw new Error("EMPTY_PDF");
      pageCount += count;
      if (pageCount > maximumPages) throw new Error(pageLimitMarker);
      const pages = await output.copyPages(source, source.getPageIndices());
      for (const page of pages) output.addPage(page);
      pageCounts.push(count);
    }
    output.setProducer("IT Tools");
    output.setCreator("IT Tools");
    output.setCreationDate(new Date(0));
    output.setModificationDate(new Date(0));
    return {
      bytes: await output.save(),
      pageCounts,
    };
  },
};
