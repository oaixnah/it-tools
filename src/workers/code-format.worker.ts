import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { executeCodeFormat } from "../lib/tools/code-format/transform";
import type { CodeFormatRequest } from "../lib/tools/code-format/types";

registerWorkerHandler(
  "code-format",
  async ({ input }: WorkerToolRequest<CodeFormatRequest>, { postResponse }) => {
    postResponse(await executeCodeFormat(input));
  },
);

export {};
