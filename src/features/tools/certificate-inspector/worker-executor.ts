import type {
  CertificateInspectionRequest,
  CertificateInspectionResult,
} from "@/lib/tools/certificate/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type { WorkerToolResponse } from "../worker-tool-executor";
import type { PkiWorkerRequest } from "../pki-worker-protocol";

export const certificateWorkerTimeoutMs = 10_000;

export class CertificateWorkerExecutor implements ToolExecutor<
  CertificateInspectionRequest,
  CertificateInspectionResult
> {
  execute(
    input: CertificateInspectionRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<CertificateInspectionResult>> {
    return new Promise((resolve) => {
      if (options.signal?.aborted) {
        resolve({
          ok: false,
          error: { code: "CANCELLED", message: "Processing cancelled." },
        });
        return;
      }
      const worker = new Worker("/workers/certificate.worker.js", {
        type: "module",
      });
      const id = crypto.randomUUID();
      let settled = false;
      const finish = (
        result: ToolExecutionResult<CertificateInspectionResult>,
      ) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        worker.terminate();
        options.signal?.removeEventListener("abort", abort);
        if (result.ok)
          options.onProgress?.({ phase: "complete", completed: 1, total: 1 });
        resolve(result);
      };
      const abort = () =>
        finish({
          ok: false,
          error: { code: "CANCELLED", message: "Processing cancelled." },
        });
      const timer = globalThis.setTimeout(
        () =>
          finish({
            ok: false,
            error: {
              code: "LIMIT_EXCEEDED",
              message:
                "Certificate inspection exceeded the safe execution time.",
              path: "timeout",
            },
          }),
        certificateWorkerTimeoutMs,
      );
      worker.onmessage = (
        event: MessageEvent<WorkerToolResponse<CertificateInspectionResult>>,
      ) => {
        if (event.data.id === id) finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message:
              event.message ||
              "The certificate parser is unavailable. Open this tool online once before using it offline.",
            path: "worker",
          },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      options.onProgress?.({ phase: "processing", completed: 0, total: 1 });
      const message: PkiWorkerRequest<CertificateInspectionRequest> = {
        id,
        operation: "certificate",
        input,
      };
      worker.postMessage(
        message,
        input.source.kind === "file" ? [input.source.bytes.buffer] : [],
      );
    });
  }
}

export const certificateWorkerExecutor = new CertificateWorkerExecutor();
