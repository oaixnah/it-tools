import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { executeTextGenerator } from "../lib/tools/text-generator/transform";
import type { TextGeneratorRequest } from "../lib/tools/text-generator/types";

registerWorkerHandler(
  "text-generator",
  ({ input }: WorkerToolRequest<TextGeneratorRequest>, { postResponse }) => {
    postResponse(executeTextGenerator(input));
  },
);

export {};
