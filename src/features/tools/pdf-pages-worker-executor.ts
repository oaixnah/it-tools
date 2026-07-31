import {
  pdfPagesWorkerTimeoutMs,
  pdfPagesWorkerUrl,
  type PdfExtractResult,
  type PdfExtractWorkerRequest,
  type PdfMergeResult,
  type PdfMergeWorkerRequest,
  type PdfMetadataInspectResult,
  type PdfMetadataInspectWorkerRequest,
  type PdfOrganizeResult,
  type PdfOrganizeWorkerRequest,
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
