import type {
  CsrGenerationRequest,
  CsrGenerationResult,
} from "@/lib/tools/csr-generator/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type { PkiWorkerRequest } from "../pki-worker-protocol";
import type { WorkerToolResponse } from "../worker-tool-executor";

export const csrGeneratorWorkerTimeoutMs = 30_000;

export class CsrGeneratorWorkerExecutor implements ToolExecutor<
  CsrGenerationRequest,
  CsrGenerationResult
> {
  execute(
    input: CsrGenerationRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<CsrGenerationResult>> {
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
      const finish = (result: ToolExecutionResult<CsrGenerationResult>) => {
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
              message: "CSR generation exceeded the safe execution time.",
              path: "timeout",
            },
          }),
        csrGeneratorWorkerTimeoutMs,
      );
      worker.onmessage = (
        event: MessageEvent<WorkerToolResponse<CsrGenerationResult>>,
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
              "The CSR generator is unavailable. Open this tool online once before using it offline.",
            path: "worker",
          },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      options.onProgress?.({ phase: "processing", completed: 0, total: 1 });
      const message: PkiWorkerRequest<CsrGenerationRequest> = {
        id,
        operation: "csr-generate",
        input,
      };
      worker.postMessage(message);
    });
  }
}

export const csrGeneratorWorkerExecutor = new CsrGeneratorWorkerExecutor();
