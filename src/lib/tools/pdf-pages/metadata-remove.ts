import { PDFDict, PDFDocument, PDFName, PDFRef } from "pdf-lib";

import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  createPdfBlob,
  pdfFail,
  readPdfFileBytes,
  validatePdfBinaryOutput,
  validateSinglePdfFile,
} from "./common";
import {
  maximumPdfPages,
  type PdfMetadataRemoveResult,
  type PdfMetadataRemoveRuntime,
} from "./types";

export async function executePdfMetadataRemove(
  file: File,
  runtime: PdfMetadataRemoveRuntime,
): Promise<ToolExecutionResult<PdfMetadataRemoveResult>> {
  const validatedFile = validateSinglePdfFile(file);
  if (!validatedFile.ok) return validatedFile;
  const source = await readPdfFileBytes(validatedFile.value);
  if (!source.ok) return source;
  let removed;
  try {
    removed = await runtime.remove(source.value);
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
  const output = validatePdfBinaryOutput(
    removed.bytes,
    "The metadata-cleared PDF exceeds the 100 MiB output limit.",
  );
  if (!output.ok) return output;
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      blob: createPdfBlob(output.value),
      pageCount: removed.pageCount,
      removedInfo: removed.removedInfo,
      removedXmpMetadata: removed.removedXmpMetadata,
      outputBytes: output.value.byteLength,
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
