import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { executeMarkdown } from "../lib/tools/markdown/transform";
import type { MarkdownRequest } from "../lib/tools/markdown/types";

registerWorkerHandler(
  "markdown",
  async ({ input }: WorkerToolRequest<MarkdownRequest>, { postResponse }) => {
    postResponse(await executeMarkdown(input));
  },
);

export {};
