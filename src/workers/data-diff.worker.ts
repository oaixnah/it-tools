import { registerWorkerHandler } from "../lib/workers/handler";
import { transformDataDiff } from "../lib/tools/data-diff/transform";
import type { DataDiffWorkerRequest } from "../lib/tools/data-diff/worker-protocol";

registerWorkerHandler(
  "data-diff",
  ({ input }: DataDiffWorkerRequest, { postResponse }) => {
    postResponse(transformDataDiff(input));
  },
);

export {};
