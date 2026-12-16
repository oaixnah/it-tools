import type { SriRequest, SriResult } from "@/lib/tools/sri-integrity/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import {
  executeWorkerTask,
  workerCompleteProgress,
  workerProcessingProgress,
} from "@/lib/workers/executor";

export const sriWorkerTimeoutMs = 30_000;

export class SriWorkerExecutor implements ToolExecutor<SriRequest, SriResult> {
  execute(
    input: SriRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<SriResult>> {
    return executeWorkerTask<SriRequest, SriResult>(input, options, {
      worker: "sri-integrity",
      request: (input, id) => ({
        id,
        input: { task: "sri-integrity", request: input },
      }),
      transfers: (input) =>
        input.input.kind === "file" ? [input.input.bytes.buffer] : undefined,
      initialProgress: workerProcessingProgress,
      completeProgress: workerCompleteProgress,
      timeoutPath: "timeout",
      workerError: {
        fallback: "The SRI worker could not complete.",
        path: "worker",
      },
    });
  }
}

export const sriWorkerExecutor = new SriWorkerExecutor();
