import type { AesGcmRequest, AesGcmResult } from "@/lib/tools/aes-gcm/types";
import type { HashCryptoWorkerInput } from "@/lib/tools/hash-hmac/worker-protocol";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../worker-tool-executor";

export const aesGcmWorkerTimeoutMs = 30_000;

function cancelled(): ToolExecutionResult<AesGcmResult> {
  return {
    ok: false,
    error: { code: "CANCELLED", message: "Processing cancelled." },
  };
}

export class AesGcmWorkerExecutor implements ToolExecutor<
  AesGcmRequest,
  AesGcmResult
> {
  execute(
    input: AesGcmRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<AesGcmResult>> {
    return new Promise((resolve) => {
      if (options.signal?.aborted) {
        resolve(cancelled());
        return;
      }

      const worker = new Worker("/workers/hash-hmac.worker.js", {
        type: "module",
      });
      const id = crypto.randomUUID();
      let settled = false;
      const finish = (result: ToolExecutionResult<AesGcmResult>) => {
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
      const abort = () => finish(cancelled());
      const timer = globalThis.setTimeout(
        () =>
          finish({
            ok: false,
            error: {
              code: "LIMIT_EXCEEDED",
              message: "AES-GCM operation exceeded the safe execution time.",
              path: "timeout",
            },
          }),
        aesGcmWorkerTimeoutMs,
      );
      worker.onmessage = (
        event: MessageEvent<WorkerToolResponse<AesGcmResult>>,
      ) => {
        if (event.data.id === id) finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message: event.message || "The AES-GCM worker could not complete.",
            path: "worker",
          },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      options.onProgress?.({ phase: "processing", completed: 0, total: 1 });

      const message: WorkerToolRequest<HashCryptoWorkerInput> = {
        id,
        input: { task: "aes-gcm", request: input },
      };
      const fileBytes =
        input.operation === "encrypt" && input.plaintext.kind === "file"
          ? input.plaintext.bytes
          : input.operation === "decrypt" &&
              input.source.kind === "fields" &&
              input.source.ciphertext.kind === "file"
            ? input.source.ciphertext.bytes
            : null;
      worker.postMessage(message, fileBytes ? [fileBytes.buffer] : []);
    });
  }
}

export const aesGcmWorkerExecutor = new AesGcmWorkerExecutor();
