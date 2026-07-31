import { PDFDocument } from "pdf-lib";

import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import {
  maximumPdfFileBytes,
  maximumPdfOutputBytes,
  maximumPdfPages,
  type PdfExtractResult,
  type PdfExtractRuntime,
} from "./types";

const pdfHeader = new TextEncoder().encode("%PDF-");
const tokenPattern = /^(\d+)(?:-(\d+))?$/u;

class PdfSelectionError extends Error {
  constructor(readonly toolError: ToolError) {
    super(toolError.message);
  }
}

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

export function parsePdfPageSelection(
  candidate: string,
  sourcePageCount: number,
  maximumPages = maximumPdfPages,
): ToolExecutionResult<number[]> {
  if (typeof candidate !== "string" || candidate.trim() === "")
    return fail(
      "EMPTY_INPUT",
      "Enter at least one page or range.",
      "selection",
    );
  if (!Number.isInteger(sourcePageCount) || sourcePageCount < 1)
    return fail("INVALID_INPUT", "The source PDF has no pages.", "file");

  const selected: number[] = [];
  for (const [tokenIndex, rawToken] of candidate.split(",").entries()) {
    const token = rawToken.trim();
    const match = tokenPattern.exec(token);
    if (!match)
      return fail(
        "INVALID_INPUT",
        "Use comma-separated pages or ranges such as 1,3-5,8-6.",
        `selection.${tokenIndex}`,
      );
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 1 ||
      end < 1
    )
      return fail(
        "INVALID_INPUT",
        "Page numbers must be positive safe integers.",
        `selection.${tokenIndex}`,
      );
    if (start > sourcePageCount || end > sourcePageCount)
      return fail(
        "INVALID_INPUT",
        `Page selection exceeds the ${sourcePageCount}-page source PDF.`,
        `selection.${tokenIndex}`,
      );
    const step = start <= end ? 1 : -1;
    for (let page = start; ; page += step) {
      selected.push(page);
      if (selected.length > maximumPages)
        return fail(
          "LIMIT_EXCEEDED",
          `The selection expands beyond ${maximumPages.toLocaleString("en-US")} output pages.`,
          "selection",
        );
      if (page === end) break;
    }
  }
  return { ok: true, value: selected };
}

export async function executePdfExtract(
  file: File,
  selection: string,
  runtime: PdfExtractRuntime,
): Promise<ToolExecutionResult<PdfExtractResult>> {
  if (!(file instanceof Blob) || file.size === 0)
    return fail("EMPTY_INPUT", "Choose a non-empty PDF file.", "file");
  if (file.size > maximumPdfFileBytes)
    return fail("LIMIT_EXCEEDED", "The PDF must not exceed 25 MiB.", "file");
  if (typeof selection !== "string" || selection.trim() === "")
    return fail(
      "EMPTY_INPUT",
      "Enter at least one page or range.",
      "selection",
    );
  const prefix = new Uint8Array(await file.slice(0, 1_024).arrayBuffer());
  if (!includesHeader(prefix))
    return fail(
      "INVALID_INPUT",
      "The selected file does not contain a PDF header.",
      "file",
    );

  let extracted;
  try {
    extracted = await runtime.extract(
      new Uint8Array(await file.arrayBuffer()),
      selection,
      maximumPdfPages,
    );
  } catch (error) {
    if (error instanceof PdfSelectionError)
      return { ok: false, error: error.toolError };
    return fail(
      "INVALID_INPUT",
      "The PDF is malformed, encrypted, or uses an unsupported structure.",
      "file",
    );
  }

  if (
    !Number.isInteger(extracted.sourcePageCount) ||
    extracted.sourcePageCount < 1 ||
    extracted.selectedPages.length < 1 ||
    extracted.selectedPages.length > maximumPdfPages ||
    extracted.selectedPages.some(
      (page) =>
        !Number.isInteger(page) || page < 1 || page > extracted.sourcePageCount,
    )
  )
    return fail(
      "INTERNAL_ERROR",
      "The PDF extractor returned invalid page metadata.",
      "worker",
    );
  if (
    extracted.bytes.byteLength === 0 ||
    extracted.bytes.byteLength > maximumPdfOutputBytes
  )
    return fail(
      "LIMIT_EXCEEDED",
      "The extracted PDF exceeds the 100 MiB output limit.",
      "output",
    );

  return {
    ok: true,
    value: {
      schemaVersion: 1,
      blob: createPdfBlob(extracted.bytes),
      sourcePageCount: extracted.sourcePageCount,
      extractedPageCount: extracted.selectedPages.length,
      selectedPages: extracted.selectedPages,
      outputBytes: extracted.bytes.byteLength,
      fileName: "extracted-pages.pdf",
    },
  };
}

export const browserPdfExtractRuntime: PdfExtractRuntime = {
  async extract(sourceBytes, selection, maximumPages) {
    const source = await PDFDocument.load(sourceBytes, {
      ignoreEncryption: false,
      updateMetadata: false,
    });
    const sourcePageCount = source.getPageCount();
    const selected = parsePdfPageSelection(
      selection,
      sourcePageCount,
      maximumPages,
    );
    if (!selected.ok) throw new PdfSelectionError(selected.error);
    const output = await PDFDocument.create();
    const pages = await output.copyPages(
      source,
      selected.value.map((page) => page - 1),
    );
    for (const page of pages) output.addPage(page);
    output.setProducer("IT Tools");
    output.setCreator("IT Tools");
    output.setCreationDate(new Date(0));
    output.setModificationDate(new Date(0));
    return {
      bytes: await output.save(),
      sourcePageCount,
      selectedPages: selected.value,
    };
  },
};
