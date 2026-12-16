import { registerWorkerHandler } from "../lib/workers/handler";
import { generateDataStructure } from "../lib/tools/codegen/transform";
import type { CodegenWorkerRequest } from "../lib/tools/codegen/worker-protocol";

registerWorkerHandler(
  "codegen",
  async ({ input }: CodegenWorkerRequest, { postResponse }) => {
    postResponse(await generateDataStructure(input));
  },
);

export {};
