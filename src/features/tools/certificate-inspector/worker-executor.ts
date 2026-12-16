import type {
  CertificateInspectionRequest,
  CertificateInspectionResult,
} from "@/lib/tools/certificate/types";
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

export const certificateWorkerTimeoutMs = 10_000;

export class CertificateWorkerExecutor implements ToolExecutor<
  CertificateInspectionRequest,
  CertificateInspectionResult
> {
  execute(
    input: CertificateInspectionRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<CertificateInspectionResult>> {
    return executeWorkerTask<
      CertificateInspectionRequest,
      CertificateInspectionResult
    >(input, options, {
      worker: "certificate-inspection",
      request: (input, id): PkiWorkerRequest<CertificateInspectionRequest> => ({
        id,
        operation: "certificate",
        input,
      }),
      transfers: (input) =>
        input.source.kind === "file" ? [input.source.bytes.buffer] : [],
      initialProgress: workerProcessingProgress,
      completeProgress: workerCompleteProgress,
      timeoutPath: "timeout",
      workerError: {
        fallback:
          "The certificate parser is unavailable. Open this tool online once before using it offline.",
        path: "worker",
      },
    });
  }
}

export const certificateWorkerExecutor = new CertificateWorkerExecutor();
