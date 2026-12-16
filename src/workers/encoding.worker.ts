import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { executeEncoding } from "../lib/tools/encoding/transform";
import type { EncodingRequest } from "../lib/tools/encoding/types";

registerWorkerHandler(
  "encoding",
  ({ input }: WorkerToolRequest<EncodingRequest>, { postResponse }) => {
    postResponse(executeEncoding(input));
  },
);

export {};
