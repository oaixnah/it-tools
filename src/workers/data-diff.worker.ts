import { transformDataDiff } from "../lib/tools/data-diff/transform";
import type {
  DataDiffWorkerRequest,
  DataDiffWorkerResponse,
} from "../features/tools/data-diff/worker-messages";

self.onmessage = (event: MessageEvent<DataDiffWorkerRequest>) => {
  const response: DataDiffWorkerResponse = {
    id: event.data.id,
    result: transformDataDiff(event.data.input),
  };
  self.postMessage(response);
};

export {};
