import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { executeCodeFormat } from "../lib/tools/code-format/transform";
import type {
  CodeFormatRequest,
  CodeFormatResponse,
} from "../lib/tools/code-format/types";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<CodeFormatRequest>>,
) => {
  const response: WorkerToolResponse<CodeFormatResponse> = {
    id: event.data.id,
    result: await executeCodeFormat(event.data.input),
  };
  self.postMessage(response);
};

export {};
