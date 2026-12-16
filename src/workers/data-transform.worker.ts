import { registerWorkerHandler } from "../lib/workers/handler";
import { transformData } from "../lib/tools/data-format/transform";
import type { DataWorkerRequest } from "../lib/tools/data-format/worker-protocol";

registerWorkerHandler(
  "data-transform",
  ({ input }: DataWorkerRequest, { postResponse }) => {
    postResponse(transformData(input));
  },
);

export {};
