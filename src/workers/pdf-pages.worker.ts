import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import {
  browserPdfExtractRuntime,
  executePdfExtract,
} from "../lib/tools/pdf-pages/extract";
import {
  browserPdfMetadataInspectRuntime,
  executePdfMetadataInspect,
} from "../lib/tools/pdf-pages/metadata";
import {
  browserPdfMetadataRemoveRuntime,
  executePdfMetadataRemove,
} from "../lib/tools/pdf-pages/metadata-remove";
import {
  browserPdfMergeRuntime,
  executePdfMerge,
} from "../lib/tools/pdf-pages/merge";
import {
  browserPdfOrganizeRuntime,
  executePdfOrganize,
} from "../lib/tools/pdf-pages/organize";
import {
  browserPdfTextWatermarkRuntime,
  executePdfTextWatermark,
} from "../lib/tools/pdf-pages/text-watermark";
import type { PdfPagesWorkerRequest } from "../lib/tools/pdf-pages/types";

registerWorkerHandler(
  "pdf-pages",
  async (
    { input }: WorkerToolRequest<PdfPagesWorkerRequest>,
    { postResponse },
  ) => {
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
    postResponse(result);
  },
);

export {};
