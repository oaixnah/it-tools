import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { executeCompression } from "../lib/tools/compression/transform";
import type { CompressionRequest } from "../lib/tools/compression/types";

registerWorkerHandler(
  "compression",
  async (
    { input }: WorkerToolRequest<CompressionRequest>,
    { postResponse },
  ) => {
    postResponse(await executeCompression(input));
  },
);

export {};
