import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { executeFileTypeInspection } from "../lib/tools/file-inspection/execute";
import { executeTextEncodingInspection } from "../lib/tools/file-inspection/text-encoding-execute";
import type { TextEncodingInspectionResult } from "../lib/tools/file-inspection/text-encoding-types";
import type {
  FileInspectionWorkerRequest,
  FileTypeInspectionResult,
} from "../lib/tools/file-inspection/types";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<FileInspectionWorkerRequest>>,
) => {
  const result =
    event.data.input.task === "file-type"
      ? await executeFileTypeInspection(event.data.input.file)
      : await executeTextEncodingInspection(event.data.input.file);
  const response: WorkerToolResponse<
    FileTypeInspectionResult | TextEncodingInspectionResult
  > = {
    id: event.data.id,
    result,
  };
  self.postMessage(response);
};

export {};
