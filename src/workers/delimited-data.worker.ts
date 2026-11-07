import { executeDelimited } from "../lib/tools/delimited-data/transform";
import type {
  DelimitedWorkerRequest,
  DelimitedWorkerResponse,
} from "../features/tools/delimited-data/worker-messages";

self.onmessage = (event: MessageEvent<DelimitedWorkerRequest>) => {
  const response: DelimitedWorkerResponse = {
    id: event.data.id,
    result: executeDelimited(event.data.input),
  };

  self.postMessage(response);
};

export {};
