import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import {
  browserPdfMergeRuntime,
  executePdfMerge,
} from "../lib/tools/pdf-pages/merge";
import {
  browserPdfExtractRuntime,
  executePdfExtract,
} from "../lib/tools/pdf-pages/extract";
import type {
  PdfPagesResult,
  PdfPagesWorkerRequest,
} from "../lib/tools/pdf-pages/types";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<PdfPagesWorkerRequest>>,
) => {
  const { input } = event.data;
  const result =
    input.task === "merge"
      ? await executePdfMerge(input.files, browserPdfMergeRuntime)
      : await executePdfExtract(
          input.file,
          input.selection,
          browserPdfExtractRuntime,
        );
  const response: WorkerToolResponse<PdfPagesResult> = {
    id: event.data.id,
    result,
  };
  self.postMessage(response);
};

export {};
