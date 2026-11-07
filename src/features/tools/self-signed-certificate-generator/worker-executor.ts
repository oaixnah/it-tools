import type {
  SelfSignedCertificateGenerationRequest,
  SelfSignedCertificateGenerationResult,
} from "@/lib/tools/self-signed-certificate/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type { PkiWorkerRequest } from "../pki-worker-protocol";
import type { WorkerToolResponse } from "../worker-tool-executor";

export const selfSignedCertificateWorkerTimeoutMs = 30_000;

export class SelfSignedCertificateWorkerExecutor implements ToolExecutor<
  SelfSignedCertificateGenerationRequest,
  SelfSignedCertificateGenerationResult
> {
  execute(
    input: SelfSignedCertificateGenerationRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<SelfSignedCertificateGenerationResult>> {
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
        result: ToolExecutionResult<SelfSignedCertificateGenerationResult>,
      ) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        worker.terminate();
        options.signal?.removeEventListener("abort", abort);
        if (result.ok) {
          options.onProgress?.({ phase: "complete", completed: 1, total: 1 });
        }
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
                "Certificate generation exceeded the safe execution time.",
              path: "timeout",
            },
          }),
        selfSignedCertificateWorkerTimeoutMs,
      );
      worker.onmessage = (
        event: MessageEvent<
          WorkerToolResponse<SelfSignedCertificateGenerationResult>
        >,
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
              "The certificate generator is unavailable. Open this tool online once before using it offline.",
            path: "worker",
          },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      options.onProgress?.({ phase: "processing", completed: 0, total: 1 });
      const message: PkiWorkerRequest<SelfSignedCertificateGenerationRequest> =
        {
          id,
          operation: "certificate-generate",
          input,
        };
      worker.postMessage(message);
    });
  }
}

export const selfSignedCertificateWorkerExecutor =
  new SelfSignedCertificateWorkerExecutor();
