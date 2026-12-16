import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { executeTextDiff } from "../lib/tools/text-diff/transform";
import type { TextDiffRequest } from "../lib/tools/text-diff/types";

registerWorkerHandler(
  "text-diff",
  ({ input }: WorkerToolRequest<TextDiffRequest>, { postResponse }) => {
    postResponse(executeTextDiff(input));
  },
);

export {};
