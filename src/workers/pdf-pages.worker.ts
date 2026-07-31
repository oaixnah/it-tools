import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import {
  browserPdfMergeRuntime,
  executePdfMerge,
} from "../lib/tools/pdf-pages/merge";
import type {
  PdfPagesResult,
  PdfPagesWorkerRequest,
} from "../lib/tools/pdf-pages/types";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<PdfPagesWorkerRequest>>,
) => {
  const { input } = event.data;
  const result = await executePdfMerge(input.files, browserPdfMergeRuntime);
  const response: WorkerToolResponse<PdfPagesResult> = {
    id: event.data.id,
    result,
  };
  self.postMessage(response);
};

export {};
