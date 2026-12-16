import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { calculateChecksumDigest } from "../lib/tools/hash-hmac/checksum-digest";
import { executeHashRequest } from "../lib/tools/hash-hmac/transform";
import type { HashRequest } from "../lib/tools/hash-hmac/types";

registerWorkerHandler(
  "checksum",
  async ({ input }: WorkerToolRequest<HashRequest>, { postResponse }) => {
    postResponse(
      await executeHashRequest(input, {
        digest: calculateChecksumDigest,
      }),
    );
  },
);

export {};
