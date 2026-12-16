import type {
  CsrGenerationRequest,
  CsrGenerationResult,
} from "@/lib/tools/csr-generator/types";
import type { PkiWorkerRequest } from "@/lib/tools/pki/worker-protocol";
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

export const csrGeneratorWorkerTimeoutMs = 30_000;

export class CsrGeneratorWorkerExecutor implements ToolExecutor<
  CsrGenerationRequest,
  CsrGenerationResult
> {
  execute(
    input: CsrGenerationRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<CsrGenerationResult>> {
    return executeWorkerTask<CsrGenerationRequest, CsrGenerationResult>(
      input,
      options,
      {
        worker: "csr-generation",
        request: (input, id): PkiWorkerRequest<CsrGenerationRequest> => ({
          id,
          operation: "csr-generate",
          input,
        }),
        initialProgress: workerProcessingProgress,
        completeProgress: workerCompleteProgress,
        timeoutPath: "timeout",
        workerError: {
          fallback:
            "The CSR generator is unavailable. Open this tool online once before using it offline.",
          path: "worker",
        },
      },
    );
  }
}

export const csrGeneratorWorkerExecutor = new CsrGeneratorWorkerExecutor();
