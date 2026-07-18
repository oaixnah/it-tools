import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { executeSerialization } from "../lib/tools/serialization/transform";
import type {
  SerializationRequest,
  SerializationResponse,
} from "../lib/tools/serialization/types";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<SerializationRequest>>,
) => {
  const response: WorkerToolResponse<SerializationResponse> = {
    id: event.data.id,
    result: await executeSerialization(event.data.input),
  };
  self.postMessage(response);
};

export {};
