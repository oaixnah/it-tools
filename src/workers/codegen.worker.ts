import { generateDataStructure } from "../lib/tools/codegen/transform";
import type {
  CodegenWorkerRequest,
  CodegenWorkerResponse,
} from "../features/tools/data-structure-generator/worker-messages";
self.onmessage = async (event: MessageEvent<CodegenWorkerRequest>) => {
  const response: CodegenWorkerResponse = {
    id: event.data.id,
    result: await generateDataStructure(event.data.input),
  };
  self.postMessage(response);
};
export {};
