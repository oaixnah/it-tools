import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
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
    input.task === "file-type"
      ? await executeFileTypeInspection(input.file)
      : input.task === "text-encoding"
        ? await executeTextEncodingInspection(input.file)
        : await executeHexPage(input.file, input.offset);
  const response: WorkerToolResponse<
    FileTypeInspectionResult | TextEncodingInspectionResult | HexPageResult
  > = {
    id: event.data.id,
    result,
  };
  self.postMessage(response);
};

export {};
