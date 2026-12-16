import type {
  PdfExtractResult,
  PdfExtractWorkerRequest,
  PdfMergeResult,
  PdfMergeWorkerRequest,
  PdfMetadataInspectResult,
  PdfMetadataInspectWorkerRequest,
  PdfMetadataRemoveResult,
  PdfMetadataRemoveWorkerRequest,
  PdfOrganizeResult,
  PdfOrganizeWorkerRequest,
  PdfTextWatermarkResult,
  PdfTextWatermarkWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import { createWorkerToolExecutor } from "./worker-tool-executor";

export const pdfMergeWorkerExecutor = createWorkerToolExecutor<
  PdfMergeWorkerRequest,
  PdfMergeResult
>({ worker: "pdf-processing" });

export const pdfExtractWorkerExecutor = createWorkerToolExecutor<
  PdfExtractWorkerRequest,
  PdfExtractResult
>({ worker: "pdf-processing" });

export const pdfOrganizeWorkerExecutor = createWorkerToolExecutor<
  PdfOrganizeWorkerRequest,
  PdfOrganizeResult
>({ worker: "pdf-processing" });

export const pdfMetadataInspectWorkerExecutor = createWorkerToolExecutor<
  PdfMetadataInspectWorkerRequest,
  PdfMetadataInspectResult
>({ worker: "pdf-metadata-inspection" });

export const pdfMetadataRemoveWorkerExecutor = createWorkerToolExecutor<
  PdfMetadataRemoveWorkerRequest,
  PdfMetadataRemoveResult
>({ worker: "pdf-metadata-removal" });

export const pdfTextWatermarkWorkerExecutor = createWorkerToolExecutor<
  PdfTextWatermarkWorkerRequest,
  PdfTextWatermarkResult
>({ worker: "pdf-text-watermarking" });
