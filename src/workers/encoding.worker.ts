import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { executeEncoding } from "../lib/tools/encoding/transform";
import type {
  EncodingRequest,
  EncodingResponse,
} from "../lib/tools/encoding/types";

self.onmessage = (event: MessageEvent<WorkerToolRequest<EncodingRequest>>) => {
  const response: WorkerToolResponse<EncodingResponse> = {
    id: event.data.id,
    result: executeEncoding(event.data.input),
  };
  self.postMessage(response);
};

export {};
