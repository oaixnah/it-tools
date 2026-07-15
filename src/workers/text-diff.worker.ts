import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { executeTextDiff } from "../lib/tools/text-diff/transform";
import type {
  TextDiffRequest,
  TextDiffResponse,
} from "../lib/tools/text-diff/types";

self.onmessage = (event: MessageEvent<WorkerToolRequest<TextDiffRequest>>) => {
  const response: WorkerToolResponse<TextDiffResponse> = {
    id: event.data.id,
    result: executeTextDiff(event.data.input),
  };
  self.postMessage(response);
};

export {};
