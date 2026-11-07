import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { executeMarkdown } from "../lib/tools/markdown/transform";
import type {
  MarkdownRequest,
  MarkdownResponse,
} from "../lib/tools/markdown/types";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<MarkdownRequest>>,
) => {
  const response: WorkerToolResponse<MarkdownResponse> = {
    id: event.data.id,
    result: await executeMarkdown(event.data.input),
  };
  self.postMessage(response);
};

export {};
