import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { createArchive } from "../lib/tools/archive-workflows/create";
import { executeArchiveExtraction } from "../lib/tools/archive-workflows/extract";
import { executeArchiveInspection } from "../lib/tools/file-inspection/archive";
import { executeFileTypeInspection } from "../lib/tools/file-inspection/execute";
import { executeHexPage } from "../lib/tools/file-inspection/hex-execute";
import { executeTextEncodingInspection } from "../lib/tools/file-inspection/text-encoding-execute";
import type { FileInspectionWorkerRequest } from "../lib/tools/file-inspection/types";

registerWorkerHandler(
  "file-inspection",
  async (
    { input }: WorkerToolRequest<FileInspectionWorkerRequest>,
    { postResponse },
  ) => {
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
    postResponse(result);
  },
);

export {};
