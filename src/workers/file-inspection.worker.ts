import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { executeFileTypeInspection } from "../lib/tools/file-inspection/execute";
import type {
  FileTypeInspectionResult,
  FileTypeWorkerRequest,
} from "../lib/tools/file-inspection/types";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<FileTypeWorkerRequest>>,
) => {
  const response: WorkerToolResponse<FileTypeInspectionResult> = {
    id: event.data.id,
    result: await executeFileTypeInspection(event.data.input.file),
  };
  self.postMessage(response);
};

export {};
