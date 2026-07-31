import { PDFDict, PDFDocument, PDFName, PDFRef } from "pdf-lib";

import type { ToolExecutionResult } from "@/lib/tools/types";
import { containsPdfHeader, createPdfBlob, pdfFail } from "./common";
import {
  maximumPdfFileBytes,
  maximumPdfOutputBytes,
  maximumPdfPages,
  type PdfMetadataRemoveResult,
  type PdfMetadataRemoveRuntime,
} from "./types";

export async function executePdfMetadataRemove(
  file: File,
  runtime: PdfMetadataRemoveRuntime,
): Promise<ToolExecutionResult<PdfMetadataRemoveResult>> {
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
  let removed;
  try {
    removed = await runtime.remove(new Uint8Array(await file.arrayBuffer()));
  } catch {
    return pdfFail(
      "INVALID_INPUT",
      "The PDF is malformed, encrypted, or uses an unsupported structure.",
      "file",
    );
  }
  if (
    !Number.isInteger(removed.pageCount) ||
    removed.pageCount < 1 ||
    typeof removed.removedInfo !== "boolean" ||
    typeof removed.removedXmpMetadata !== "boolean"
  )
    return pdfFail(
      "INTERNAL_ERROR",
      "The PDF metadata remover returned invalid metadata.",
      "worker",
    );
  if (removed.pageCount > maximumPdfPages)
    return pdfFail(
      "LIMIT_EXCEEDED",
      "The PDF must not exceed 2,000 pages.",
      "file",
    );
  if (
    removed.bytes.byteLength === 0 ||
    removed.bytes.byteLength > maximumPdfOutputBytes
  )
    return pdfFail(
      "LIMIT_EXCEEDED",
      "The metadata-cleared PDF exceeds the 100 MiB output limit.",
      "output",
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      blob: createPdfBlob(removed.bytes),
      pageCount: removed.pageCount,
      removedInfo: removed.removedInfo,
      removedXmpMetadata: removed.removedXmpMetadata,
      outputBytes: removed.bytes.byteLength,
      fileName: "metadata-cleared.pdf",
    },
  };
}

function deleteReferencedObject(document: PDFDocument, object: unknown): void {
  if (object instanceof PDFRef) document.context.delete(object);
}

export const browserPdfMetadataRemoveRuntime: PdfMetadataRemoveRuntime = {
  async remove(sourceBytes) {
    const document = await PDFDocument.load(sourceBytes, {
      ignoreEncryption: false,
      updateMetadata: false,
    });
    const pageCount = document.getPageCount();
    const infoReference = document.context.trailerInfo.Info;
    const info = infoReference
      ? document.context.lookupMaybe(infoReference, PDFDict)
      : undefined;
    const removedInfo = Boolean(infoReference || info);
    deleteReferencedObject(document, infoReference);
    document.context.trailerInfo.Info = undefined;

    const metadataName = PDFName.of("Metadata");
    const metadataReference = document.catalog.get(metadataName);
    const removedXmpMetadata = document.catalog.delete(metadataName);
    deleteReferencedObject(document, metadataReference);

    return {
      bytes: await document.save(),
      pageCount,
      removedInfo,
      removedXmpMetadata,
    };
  },
};
