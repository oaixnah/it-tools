import type { AesGcmRequest, AesGcmResult } from "@/lib/tools/aes-gcm/types";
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

export const aesGcmWorkerTimeoutMs = 30_000;

export class AesGcmWorkerExecutor implements ToolExecutor<
  AesGcmRequest,
  AesGcmResult
> {
  execute(
    input: AesGcmRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<AesGcmResult>> {
    return executeWorkerTask<AesGcmRequest, AesGcmResult>(input, options, {
      worker: "aes-gcm",
      request: (input, id) => ({
        id,
        input: { task: "aes-gcm", request: input },
      }),
      transfers: (input) => {
        const fileBytes =
          input.operation === "encrypt" && input.plaintext.kind === "file"
            ? input.plaintext.bytes
            : input.operation === "decrypt" &&
                input.source.kind === "fields" &&
                input.source.ciphertext.kind === "file"
              ? input.source.ciphertext.bytes
              : null;
        return fileBytes ? [fileBytes.buffer] : [];
      },
      initialProgress: workerProcessingProgress,
      completeProgress: workerCompleteProgress,
      timeoutPath: "timeout",
      workerError: {
        fallback: "The AES-GCM worker could not complete.",
        path: "worker",
      },
    });
  }
}

export const aesGcmWorkerExecutor = new AesGcmWorkerExecutor();
