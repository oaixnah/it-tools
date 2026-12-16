import type {
  CsrInspectionRequest,
  CsrInspectionResult,
} from "@/lib/tools/csr/types";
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

export const csrWorkerTimeoutMs = 10_000;

export class CsrWorkerExecutor implements ToolExecutor<
  CsrInspectionRequest,
  CsrInspectionResult
> {
  execute(
    input: CsrInspectionRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<CsrInspectionResult>> {
    return executeWorkerTask<CsrInspectionRequest, CsrInspectionResult>(
      input,
      options,
      {
        worker: "csr-inspection",
        request: (input, id): PkiWorkerRequest<CsrInspectionRequest> => ({
          id,
          operation: "csr",
          input,
        }),
        initialProgress: workerProcessingProgress,
        completeProgress: workerCompleteProgress,
        timeoutPath: "timeout",
        workerError: {
          fallback:
            "The CSR parser is unavailable. Open this tool online once before using it offline.",
          path: "worker",
        },
      },
    );
  }
}

export const csrWorkerExecutor = new CsrWorkerExecutor();
