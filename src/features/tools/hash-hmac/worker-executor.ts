import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type { HashRequest, HashResult } from "@/lib/tools/hash-hmac/types";
import type { HashCryptoWorkerInput } from "@/lib/tools/hash-hmac/worker-protocol";
import { isChecksumAlgorithm } from "@/lib/tools/hash-hmac/algorithms";
import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../worker-tool-executor";

export const hashWorkerTimeoutMs = 30_000;

export class HashWorkerExecutor implements ToolExecutor<
  HashRequest,
  HashResult
> {
  execute(
    input: HashRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<HashResult>> {
    return new Promise((resolve) => {
      if (options.signal?.aborted) {
        resolve({
          ok: false,
          error: { code: "CANCELLED", message: "Processing cancelled." },
        });
        return;
      }

      const workerUrl = isChecksumAlgorithm(input.algorithm)
        ? "/workers/checksum.worker.js"
        : "/workers/hash-hmac.worker.js";
      const worker = new Worker(workerUrl, {
        type: "module",
      });
      const id = crypto.randomUUID();
      let settled = false;
      const finish = (result: ToolExecutionResult<HashResult>) => {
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
              message: "Hash calculation exceeded the safe execution time.",
              path: "timeout",
            },
          }),
        hashWorkerTimeoutMs,
      );
      worker.onmessage = (
        event: MessageEvent<WorkerToolResponse<HashResult>>,
      ) => {
        if (event.data.id === id) finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message:
              event.message || "The Hash/checksum worker could not complete.",
            path: "worker",
          },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      options.onProgress?.({ phase: "processing", completed: 0, total: 1 });

      const workerInput: HashRequest | HashCryptoWorkerInput =
        isChecksumAlgorithm(input.algorithm)
          ? input
          : { task: "hash-hmac", request: input };
      const message: WorkerToolRequest<HashRequest | HashCryptoWorkerInput> = {
        id,
        input: workerInput,
      };
      if (input.input.kind === "file") {
        worker.postMessage(message, [input.input.bytes.buffer]);
      } else {
        worker.postMessage(message);
      }
    });
  }
}

export const hashWorkerExecutor = new HashWorkerExecutor();
