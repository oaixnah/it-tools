import type { PkiWorkerRequest } from "@/lib/tools/pki/worker-protocol";
import type {
  PkiFormatRequest,
  PkiFormatResult,
} from "@/lib/tools/pki-format/types";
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

export const pemDerWorkerTimeoutMs = 10_000;

export class PemDerWorkerExecutor implements ToolExecutor<
  PkiFormatRequest,
  PkiFormatResult
> {
  execute(
    input: PkiFormatRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<PkiFormatResult>> {
    return executeWorkerTask<PkiFormatRequest, PkiFormatResult>(
      input,
      options,
      {
        worker: "pem-der-conversion",
        request: (input, id): PkiWorkerRequest<PkiFormatRequest> => ({
          id,
          operation: "pem-der-convert",
          input,
        }),
        initialProgress: workerProcessingProgress,
        completeProgress: workerCompleteProgress,
        timeoutPath: "timeout",
        workerError: {
          fallback:
            "The PKI parser is unavailable. Open this tool online once before using it offline.",
          path: "worker",
        },
      },
    );
  }
}

export const pemDerWorkerExecutor = new PemDerWorkerExecutor();
