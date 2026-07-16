import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { executeTextGenerator } from "../lib/tools/text-generator/transform";
import type {
  TextGeneratorRequest,
  TextGeneratorResponse,
} from "../lib/tools/text-generator/types";

self.onmessage = (
  event: MessageEvent<WorkerToolRequest<TextGeneratorRequest>>,
) => {
  const response: WorkerToolResponse<TextGeneratorResponse> = {
    id: event.data.id,
    result: executeTextGenerator(event.data.input),
  };
  self.postMessage(response);
};

export {};
