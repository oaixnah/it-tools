import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { calculateChecksumDigest } from "../lib/tools/hash-hmac/checksum-digest";
import { executeHashRequest } from "../lib/tools/hash-hmac/transform";
import type { HashRequest, HashResult } from "../lib/tools/hash-hmac/types";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<HashRequest>>,
) => {
  const response: WorkerToolResponse<HashResult> = {
    id: event.data.id,
    result: await executeHashRequest(event.data.input, {
      digest: calculateChecksumDigest,
    }),
  };
  self.postMessage(response);
};

export {};
