import { registerWorkerHandler } from "../lib/workers/handler";
import { executeTextTool } from "../lib/tools/text/transform";
import type { TextWorkerRequest } from "../lib/tools/text/worker-protocol";

registerWorkerHandler(
  "text",
  ({ input }: TextWorkerRequest, { postResponse }) => {
    postResponse(executeTextTool(input));
  },
);

export {};
