import { isChecksumAlgorithm } from "@/lib/tools/hash-hmac/algorithms";
import type { HashRequest, HashResult } from "@/lib/tools/hash-hmac/types";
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

export const hashWorkerTimeoutMs = 30_000;

export class HashWorkerExecutor implements ToolExecutor<
  HashRequest,
  HashResult
> {
  execute(
    input: HashRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<HashResult>> {
    return executeWorkerTask<HashRequest, HashResult>(input, options, {
      worker: isChecksumAlgorithm(input.algorithm)
        ? "checksum"
        : "hash-calculation",
      request: (input, id) => ({
        id,
        input: isChecksumAlgorithm(input.algorithm)
          ? input
          : { task: "hash-hmac", request: input },
      }),
      transfers: (input) =>
        input.input.kind === "file" ? [input.input.bytes.buffer] : undefined,
      initialProgress: workerProcessingProgress,
      completeProgress: workerCompleteProgress,
      timeoutPath: "timeout",
      workerError: {
        fallback: "The Hash/checksum worker could not complete.",
        path: "worker",
      },
    });
  }
}

export const hashWorkerExecutor = new HashWorkerExecutor();
