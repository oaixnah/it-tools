import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { executeMergeConflict } from "../lib/tools/merge-conflict/transform";
import type { MergeConflictRequest } from "../lib/tools/merge-conflict/types";

registerWorkerHandler(
  "merge-conflict",
  ({ input }: WorkerToolRequest<MergeConflictRequest>, { postResponse }) => {
    postResponse(executeMergeConflict(input));
  },
);

export {};
