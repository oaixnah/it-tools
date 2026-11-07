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
import {
  browserPdfOrganizeRuntime,
  executePdfOrganize,
} from "../lib/tools/pdf-pages/organize";
import {
  browserPdfMetadataInspectRuntime,
  executePdfMetadataInspect,
} from "../lib/tools/pdf-pages/metadata";
import {
  browserPdfMetadataRemoveRuntime,
  executePdfMetadataRemove,
} from "../lib/tools/pdf-pages/metadata-remove";
import {
  browserPdfTextWatermarkRuntime,
  executePdfTextWatermark,
} from "../lib/tools/pdf-pages/text-watermark";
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
      : input.task === "extract"
        ? await executePdfExtract(
            input.file,
            input.selection,
            browserPdfExtractRuntime,
          )
        : input.task === "organize"
          ? await executePdfOrganize(
              input.file,
              input.instructions,
              browserPdfOrganizeRuntime,
            )
          : input.task === "inspect-metadata"
            ? await executePdfMetadataInspect(
                input.file,
                browserPdfMetadataInspectRuntime,
              )
            : input.task === "remove-metadata"
              ? await executePdfMetadataRemove(
                  input.file,
                  browserPdfMetadataRemoveRuntime,
                )
              : await executePdfTextWatermark(
                  input.file,
                  {
                    text: input.text,
                    fontSize: input.fontSize,
                    opacity: input.opacity,
                    color: input.color,
                    rotation: input.rotation,
                  },
                  browserPdfTextWatermarkRuntime,
                );
  const response: WorkerToolResponse<PdfPagesResult> = {
    id: event.data.id,
    result,
  };
  self.postMessage(response);
};

export {};
