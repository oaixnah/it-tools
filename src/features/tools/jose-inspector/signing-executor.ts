import type { HashCryptoWorkerInput } from "@/lib/tools/hash-hmac/worker-protocol";
import type {
  JoseSigningRequest,
  JoseSigningResult,
} from "@/lib/tools/jws-signing/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../worker-tool-executor";

export const joseSigningTimeoutMs = 30_000;

function cancelledFailure(): ToolExecutionResult<JoseSigningResult> {
  return {
    ok: false,
    error: { code: "CANCELLED", message: "Processing cancelled." },
  };
}

function timeoutFailure(): ToolExecutionResult<JoseSigningResult> {
  return {
    ok: false,
    error: {
      code: "LIMIT_EXCEEDED",
      message: "JWS signing exceeded the safe execution time.",
      path: "timeout",
    },
  };
}

export class JoseSigningWorkerExecutor implements ToolExecutor<
  JoseSigningRequest,
  JoseSigningResult
> {
  execute(
    input: JoseSigningRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<JoseSigningResult>> {
    return new Promise((resolve) => {
      if (options.signal?.aborted) {
        resolve(cancelledFailure());
        return;
      }
      const worker = new Worker("/workers/hash-hmac.worker.js", {
        type: "module",
      });
      const id = crypto.randomUUID();
      let settled = false;
      const finish = (result: ToolExecutionResult<JoseSigningResult>) => {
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
      const abort = () => finish(cancelledFailure());
      const timer = globalThis.setTimeout(
        () => finish(timeoutFailure()),
        joseSigningTimeoutMs,
      );
      worker.onmessage = (
        event: MessageEvent<WorkerToolResponse<JoseSigningResult>>,
      ) => {
        if (event.data.id === id) finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message:
              event.message || "The JWS signing worker could not complete.",
            path: "worker",
          },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      options.onProgress?.({ phase: "signing", completed: 0, total: 1 });
      const workerInput: HashCryptoWorkerInput = {
        task: "jws-signing",
        request: input,
      };
      const message: WorkerToolRequest<HashCryptoWorkerInput> = {
        id,
        input: workerInput,
      };
      const transfers = [
        ...(input.payload.kind === "file" ? [input.payload.bytes.buffer] : []),
        ...(input.key.kind === "file" ? [input.key.bytes.buffer] : []),
      ];
      worker.postMessage(message, transfers);
    });
  }
}

export const joseSigningWorkerExecutor = new JoseSigningWorkerExecutor();
