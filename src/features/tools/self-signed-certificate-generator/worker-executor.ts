import type {
  SelfSignedCertificateGenerationRequest,
  SelfSignedCertificateGenerationResult,
} from "@/lib/tools/self-signed-certificate/types";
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

export const selfSignedCertificateWorkerTimeoutMs = 30_000;

export class SelfSignedCertificateWorkerExecutor implements ToolExecutor<
  SelfSignedCertificateGenerationRequest,
  SelfSignedCertificateGenerationResult
> {
  execute(
    input: SelfSignedCertificateGenerationRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<SelfSignedCertificateGenerationResult>> {
    return executeWorkerTask<
      SelfSignedCertificateGenerationRequest,
      SelfSignedCertificateGenerationResult
    >(input, options, {
      worker: "certificate-generation",
      request: (
        input,
        id,
      ): PkiWorkerRequest<SelfSignedCertificateGenerationRequest> => ({
        id,
        operation: "certificate-generate",
        input,
      }),
      initialProgress: workerProcessingProgress,
      completeProgress: workerCompleteProgress,
      timeoutPath: "timeout",
      workerError: {
        fallback:
          "The certificate generator is unavailable. Open this tool online once before using it offline.",
        path: "worker",
      },
    });
  }
}

export const selfSignedCertificateWorkerExecutor =
  new SelfSignedCertificateWorkerExecutor();
