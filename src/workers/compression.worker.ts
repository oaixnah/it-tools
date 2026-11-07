import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { executeCompression } from "../lib/tools/compression/transform";
import type {
  CompressionRequest,
  CompressionResponse,
} from "../lib/tools/compression/types";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<CompressionRequest>>,
) => {
  const response: WorkerToolResponse<CompressionResponse> = {
    id: event.data.id,
    result: await executeCompression(event.data.input),
  };
  self.postMessage(response);
};

export {};
