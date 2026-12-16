import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { executeRegex } from "../lib/tools/regex/transform";
import type { RegexRequest } from "../lib/tools/regex/types";

registerWorkerHandler(
  "regex",
  ({ input }: WorkerToolRequest<RegexRequest>, { postResponse }) => {
    postResponse(executeRegex(input));
  },
);

export {};
