import { executeExpression } from "../lib/tools/expression/transform";
import type {
  ExpressionWorkerRequest,
  ExpressionWorkerResponse,
} from "../features/tools/query-transform-lab/worker-messages";
self.onmessage = async (event: MessageEvent<ExpressionWorkerRequest>) => {
  const response: ExpressionWorkerResponse = {
    id: event.data.id,
    result: await executeExpression(event.data.input),
  };
  self.postMessage(response);
};
export {};
