import { transformData } from "../lib/tools/data-format/transform";
import type {
  DataWorkerRequest,
  DataWorkerResponse,
} from "../features/tools/data-format/worker-messages";

self.onmessage = (event: MessageEvent<DataWorkerRequest>) => {
  const response: DataWorkerResponse = {
    id: event.data.id,
    result: transformData(event.data.input),
  };

  self.postMessage(response);
};

export {};
