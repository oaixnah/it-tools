import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { executeUnicodeTool } from "../lib/tools/unicode/transform";
import type {
  UnicodeToolRequest,
  UnicodeToolResponse,
} from "../lib/tools/unicode/types";

self.onmessage = (
  event: MessageEvent<WorkerToolRequest<UnicodeToolRequest>>,
) => {
  const response: WorkerToolResponse<UnicodeToolResponse> = {
    id: event.data.id,
    result: executeUnicodeTool(event.data.input),
  };
  self.postMessage(response);
};

export {};
