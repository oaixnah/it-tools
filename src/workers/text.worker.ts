import type {
  TextWorkerRequest,
  TextWorkerResponse,
} from "../features/tools/text/worker-messages";
import { executeTextTool } from "../lib/tools/text/transform";

self.onmessage = (event: MessageEvent<TextWorkerRequest>) => {
  const response: TextWorkerResponse = {
    id: event.data.id,
    result: executeTextTool(event.data.input),
  };
  self.postMessage(response);
};

export {};
