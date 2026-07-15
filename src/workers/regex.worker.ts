import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { executeRegex } from "../lib/tools/regex/transform";
import type { RegexRequest, RegexResponse } from "../lib/tools/regex/types";

self.onmessage = (event: MessageEvent<WorkerToolRequest<RegexRequest>>) => {
  const response: WorkerToolResponse<RegexResponse> = {
    id: event.data.id,
    result: executeRegex(event.data.input),
  };
  self.postMessage(response);
};

export {};
