import { registerWorkerHandler } from "../lib/workers/handler";
import { executeSchemaTool } from "../lib/tools/schema/transform";
import type { SchemaWorkerRequest } from "../lib/tools/schema/worker-protocol";

registerWorkerHandler(
  "schema",
  async ({ input }: SchemaWorkerRequest, { postProgress, postResponse }) => {
    postProgress({ phase: input.mode, completed: 0, total: 1 });
    postResponse(await executeSchemaTool(input));
  },
);

export {};
