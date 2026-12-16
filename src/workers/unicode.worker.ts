import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { executeUnicodeTool } from "../lib/tools/unicode/transform";
import type { UnicodeToolRequest } from "../lib/tools/unicode/types";

registerWorkerHandler(
  "unicode",
  ({ input }: WorkerToolRequest<UnicodeToolRequest>, { postResponse }) => {
    postResponse(executeUnicodeTool(input));
  },
);

export {};
