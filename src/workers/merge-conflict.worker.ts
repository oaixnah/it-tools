import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { executeMergeConflict } from "../lib/tools/merge-conflict/transform";
import type {
  MergeConflictRequest,
  MergeConflictResponse,
} from "../lib/tools/merge-conflict/types";

self.onmessage = (
  event: MessageEvent<WorkerToolRequest<MergeConflictRequest>>,
) => {
  const response: WorkerToolResponse<MergeConflictResponse> = {
    id: event.data.id,
    result: executeMergeConflict(event.data.input),
  };
  self.postMessage(response);
};

export {};
