import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type { TextToolRequest, TextToolResponse } from "@/lib/tools/text/types";
import { executeWorkerTask } from "@/lib/workers/executor";

export const textWorkerTimeoutMs = 10_000;

export class TextWorkerExecutor implements ToolExecutor<
  TextToolRequest,
  TextToolResponse
> {
  execute(
    input: TextToolRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<TextToolResponse>> {
    return executeWorkerTask<TextToolRequest, TextToolResponse>(
      input,
      options,
      {
        worker: "text",
        timeoutCode: "INTERNAL_ERROR",
        workerError: {
          fallback: "The text worker could not complete the request.",
        },
      },
    );
  }
}

export const textWorkerExecutor = new TextWorkerExecutor();
