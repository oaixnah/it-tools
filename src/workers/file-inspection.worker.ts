import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { createArchive } from "../lib/tools/archive-workflows/create";
import { executeArchiveExtraction } from "../lib/tools/archive-workflows/extract";
import type {
  ArchiveExtractionResult,
  CreatedArchive,
} from "../lib/tools/archive-workflows/types";
import { executeArchiveInspection } from "../lib/tools/file-inspection/archive";
import type { ArchiveInspectionResult } from "../lib/tools/file-inspection/archive-types";
import { executeFileTypeInspection } from "../lib/tools/file-inspection/execute";
import { executeHexPage } from "../lib/tools/file-inspection/hex-execute";
import type { HexPageResult } from "../lib/tools/file-inspection/hex-types";
import { executeTextEncodingInspection } from "../lib/tools/file-inspection/text-encoding-execute";
import type { TextEncodingInspectionResult } from "../lib/tools/file-inspection/text-encoding-types";
import type {
  FileInspectionWorkerRequest,
  FileTypeInspectionResult,
} from "../lib/tools/file-inspection/types";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<FileInspectionWorkerRequest>>,
) => {
  const { input } = event.data;
  const result =
    input.task === "archive-create"
      ? await createArchive(input)
      : input.task === "archive-extract"
        ? await executeArchiveExtraction(input)
        : input.task === "file-type"
          ? await executeFileTypeInspection(input.file)
          : input.task === "text-encoding"
            ? await executeTextEncodingInspection(input.file)
            : input.task === "hex-page"
              ? await executeHexPage(input.file, input.offset)
              : await executeArchiveInspection(input.file);
  const response: WorkerToolResponse<
    | FileTypeInspectionResult
    | TextEncodingInspectionResult
    | HexPageResult
    | ArchiveInspectionResult
    | CreatedArchive
    | ArchiveExtractionResult
  > = {
    id: event.data.id,
    result,
  };
  self.postMessage(response);
};

export {};
