import { degrees, PDFDocument } from "pdf-lib";

import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import {
  maximumPdfFileBytes,
  maximumPdfOutputBytes,
  maximumPdfPages,
  type PdfOrganizedPage,
  type PdfOrganizeResult,
  type PdfOrganizeRuntime,
} from "./types";

const pdfHeader = new TextEncoder().encode("%PDF-");
const instructionPattern = /^(\d+)(?:-(\d+))?(?:@(0|90|180|270))?$/u;

class PdfInstructionError extends Error {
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

export function parsePdfPageInstructions(
  candidate: string,
  sourcePageCount: number,
  maximumPages = maximumPdfPages,
): ToolExecutionResult<
  Array<{ sourcePage: number; rotation: 0 | 90 | 180 | 270 }>
> {
  if (typeof candidate !== "string" || candidate.trim() === "")
    return fail(
      "EMPTY_INPUT",
      "Enter at least one page instruction.",
      "instructions",
    );
  if (!Number.isInteger(sourcePageCount) || sourcePageCount < 1)
    return fail("INVALID_INPUT", "The source PDF has no pages.", "file");

  const pages: Array<{
    sourcePage: number;
    rotation: 0 | 90 | 180 | 270;
  }> = [];
  for (const [tokenIndex, rawToken] of candidate.split(",").entries()) {
    const match = instructionPattern.exec(rawToken.trim());
    if (!match)
      return fail(
        "INVALID_INPUT",
        "Use instructions such as 3@90,1-2@180,1.",
        `instructions.${tokenIndex}`,
      );
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    const rotation = Number(match[3] ?? 0) as 0 | 90 | 180 | 270;
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 1 ||
      end < 1
    )
      return fail(
        "INVALID_INPUT",
        "Page numbers must be positive safe integers.",
        `instructions.${tokenIndex}`,
      );
    if (start > sourcePageCount || end > sourcePageCount)
      return fail(
        "INVALID_INPUT",
        `Page instructions exceed the ${sourcePageCount}-page source PDF.`,
        `instructions.${tokenIndex}`,
      );
    const step = start <= end ? 1 : -1;
    for (let page = start; ; page += step) {
      pages.push({ sourcePage: page, rotation });
      if (pages.length > maximumPages)
        return fail(
          "LIMIT_EXCEEDED",
          `The instructions expand beyond ${maximumPages.toLocaleString("en-US")} output pages.`,
          "instructions",
        );
      if (page === end) break;
    }
  }
  return { ok: true, value: pages };
}

export async function executePdfOrganize(
  file: File,
  instructions: string,
  runtime: PdfOrganizeRuntime,
): Promise<ToolExecutionResult<PdfOrganizeResult>> {
  if (!(file instanceof Blob) || file.size === 0)
    return fail("EMPTY_INPUT", "Choose a non-empty PDF file.", "file");
  if (file.size > maximumPdfFileBytes)
    return fail("LIMIT_EXCEEDED", "The PDF must not exceed 25 MiB.", "file");
  if (typeof instructions !== "string" || instructions.trim() === "")
    return fail(
      "EMPTY_INPUT",
      "Enter at least one page instruction.",
      "instructions",
    );
  const prefix = new Uint8Array(await file.slice(0, 1_024).arrayBuffer());
  if (!includesHeader(prefix))
    return fail(
      "INVALID_INPUT",
      "The selected file does not contain a PDF header.",
      "file",
    );

  let organized;
  try {
    organized = await runtime.organize(
      new Uint8Array(await file.arrayBuffer()),
      instructions,
      maximumPdfPages,
    );
  } catch (error) {
    if (error instanceof PdfInstructionError)
      return { ok: false, error: error.toolError };
    return fail(
      "INVALID_INPUT",
      "The PDF is malformed, encrypted, or uses an unsupported structure.",
      "file",
    );
  }
  if (
    !Number.isInteger(organized.sourcePageCount) ||
    organized.sourcePageCount < 1 ||
    organized.pages.length < 1 ||
    organized.pages.length > maximumPdfPages ||
    organized.pages.some(
      (page) =>
        !Number.isInteger(page.sourcePage) ||
        page.sourcePage < 1 ||
        page.sourcePage > organized.sourcePageCount ||
        ![0, 90, 180, 270].includes(page.rotation) ||
        ![0, 90, 180, 270].includes(page.outputRotation),
    )
  )
    return fail(
      "INTERNAL_ERROR",
      "The PDF organizer returned invalid page metadata.",
      "worker",
    );
  if (
    organized.bytes.byteLength === 0 ||
    organized.bytes.byteLength > maximumPdfOutputBytes
  )
    return fail(
      "LIMIT_EXCEEDED",
      "The organized PDF exceeds the 100 MiB output limit.",
      "output",
    );

  return {
    ok: true,
    value: {
      schemaVersion: 1,
      blob: createPdfBlob(organized.bytes),
      sourcePageCount: organized.sourcePageCount,
      outputPageCount: organized.pages.length,
      pages: organized.pages,
      outputBytes: organized.bytes.byteLength,
      fileName: "organized-pages.pdf",
    },
  };
}

export const browserPdfOrganizeRuntime: PdfOrganizeRuntime = {
  async organize(sourceBytes, instructions, maximumPages) {
    const source = await PDFDocument.load(sourceBytes, {
      ignoreEncryption: false,
      updateMetadata: false,
    });
    const sourcePageCount = source.getPageCount();
    const parsed = parsePdfPageInstructions(
      instructions,
      sourcePageCount,
      maximumPages,
    );
    if (!parsed.ok) throw new PdfInstructionError(parsed.error);
    const output = await PDFDocument.create();
    const copied = await output.copyPages(
      source,
      parsed.value.map((page) => page.sourcePage - 1),
    );
    const pages: PdfOrganizedPage[] = copied.map((page, index) => {
      const instruction = parsed.value[index]!;
      const outputRotation = ((page.getRotation().angle +
        instruction.rotation) %
        360) as 0 | 90 | 180 | 270;
      page.setRotation(degrees(outputRotation));
      output.addPage(page);
      return { ...instruction, outputRotation };
    });
    output.setProducer("IT Tools");
    output.setCreator("IT Tools");
    output.setCreationDate(new Date(0));
    output.setModificationDate(new Date(0));
    return {
      bytes: await output.save(),
      sourcePageCount,
      pages,
    };
  },
};
