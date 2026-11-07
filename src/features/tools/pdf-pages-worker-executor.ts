import {
  pdfPagesWorkerTimeoutMs,
  pdfPagesWorkerUrl,
  type PdfExtractResult,
  type PdfExtractWorkerRequest,
  type PdfMergeResult,
  type PdfMergeWorkerRequest,
  type PdfMetadataInspectResult,
  type PdfMetadataInspectWorkerRequest,
  type PdfMetadataRemoveResult,
  type PdfMetadataRemoveWorkerRequest,
  type PdfOrganizeResult,
  type PdfOrganizeWorkerRequest,
  type PdfTextWatermarkResult,
  type PdfTextWatermarkWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import { createWorkerToolExecutor } from "./worker-tool-executor";

export const pdfMergeWorkerExecutor = createWorkerToolExecutor<
  PdfMergeWorkerRequest,
  PdfMergeResult
>({
  workerUrl: pdfPagesWorkerUrl,
  timeoutMs: pdfPagesWorkerTimeoutMs,
  label: "PDF processing",
});

export const pdfExtractWorkerExecutor = createWorkerToolExecutor<
  PdfExtractWorkerRequest,
  PdfExtractResult
>({
  workerUrl: pdfPagesWorkerUrl,
  timeoutMs: pdfPagesWorkerTimeoutMs,
  label: "PDF processing",
});

export const pdfOrganizeWorkerExecutor = createWorkerToolExecutor<
  PdfOrganizeWorkerRequest,
  PdfOrganizeResult
>({
  workerUrl: pdfPagesWorkerUrl,
  timeoutMs: pdfPagesWorkerTimeoutMs,
  label: "PDF processing",
});

export const pdfMetadataInspectWorkerExecutor = createWorkerToolExecutor<
  PdfMetadataInspectWorkerRequest,
  PdfMetadataInspectResult
>({
  workerUrl: pdfPagesWorkerUrl,
  timeoutMs: pdfPagesWorkerTimeoutMs,
  label: "PDF metadata inspection",
});

export const pdfMetadataRemoveWorkerExecutor = createWorkerToolExecutor<
  PdfMetadataRemoveWorkerRequest,
  PdfMetadataRemoveResult
>({
  workerUrl: pdfPagesWorkerUrl,
  timeoutMs: pdfPagesWorkerTimeoutMs,
  label: "PDF metadata removal",
});

export const pdfTextWatermarkWorkerExecutor = createWorkerToolExecutor<
  PdfTextWatermarkWorkerRequest,
  PdfTextWatermarkResult
>({
  workerUrl: pdfPagesWorkerUrl,
  timeoutMs: pdfPagesWorkerTimeoutMs,
  label: "PDF text watermarking",
});
