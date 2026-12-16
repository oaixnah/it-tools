import { registerWorkerHandler } from "../lib/workers/handler";
import { executeExpression } from "../lib/tools/expression/transform";
import type { ExpressionWorkerRequest } from "../lib/tools/expression/worker-protocol";

registerWorkerHandler(
  "expression",
  async ({ input }: ExpressionWorkerRequest, { postResponse }) => {
    postResponse(await executeExpression(input));
  },
);

export {};
