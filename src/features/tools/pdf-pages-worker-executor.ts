import {
  pdfPagesWorkerTimeoutMs,
  pdfPagesWorkerUrl,
  type PdfMergeResult,
  type PdfMergeWorkerRequest,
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
