import { registerWorkerHandler } from "../lib/workers/handler";
import { executeDelimited } from "../lib/tools/delimited-data/transform";
import type { DelimitedWorkerRequest } from "../lib/tools/delimited-data/worker-protocol";

registerWorkerHandler(
  "delimited-data",
  ({ input }: DelimitedWorkerRequest, { postResponse }) => {
    postResponse(executeDelimited(input));
  },
);

export {};
