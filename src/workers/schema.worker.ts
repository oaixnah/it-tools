import { executeSchemaTool } from "../lib/tools/schema/transform";
import type {
  SchemaWorkerRequest,
  SchemaWorkerResponse,
} from "../features/tools/json-schema-mock/worker-messages";

self.onmessage = async (event: MessageEvent<SchemaWorkerRequest>) => {
  const { id, input } = event.data;
  const progress: SchemaWorkerResponse = {
    id,
    progress: { phase: input.mode, completed: 0, total: 1 },
  };
  self.postMessage(progress);
  const result: SchemaWorkerResponse = {
    id,
    result: await executeSchemaTool(input),
  };
  self.postMessage(result);
};

export {};
