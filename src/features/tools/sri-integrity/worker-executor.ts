import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type { SriRequest, SriResult } from "@/lib/tools/sri-integrity/types";
import type { HashCryptoWorkerInput } from "@/lib/tools/hash-hmac/worker-protocol";
import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../worker-tool-executor";

export const sriWorkerTimeoutMs = 30_000;

export class SriWorkerExecutor implements ToolExecutor<SriRequest, SriResult> {
  execute(
    input: SriRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<SriResult>> {
    return new Promise((resolve) => {
      if (options.signal?.aborted) {
        resolve({
          ok: false,
          error: { code: "CANCELLED", message: "Processing cancelled." },
        });
        return;
      }

      const worker = new Worker("/workers/hash-hmac.worker.js", {
        type: "module",
      });
      const id = crypto.randomUUID();
      let settled = false;
      const finish = (result: ToolExecutionResult<SriResult>) => {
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
              message: "SRI calculation exceeded the safe execution time.",
              path: "timeout",
            },
          }),
        sriWorkerTimeoutMs,
      );
      worker.onmessage = (
        event: MessageEvent<WorkerToolResponse<SriResult>>,
      ) => {
        if (event.data.id === id) finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message: event.message || "The SRI worker could not complete.",
            path: "worker",
          },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      options.onProgress?.({ phase: "processing", completed: 0, total: 1 });

      const workerInput: HashCryptoWorkerInput = {
        task: "sri-integrity",
        request: input,
      };
      const message: WorkerToolRequest<HashCryptoWorkerInput> = {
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

export const sriWorkerExecutor = new SriWorkerExecutor();
