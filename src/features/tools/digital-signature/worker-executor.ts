import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  DigitalSignatureRequest,
  DigitalSignatureResult,
} from "@/lib/tools/digital-signature/types";
import type { HashCryptoWorkerInput } from "@/lib/tools/hash-hmac/worker-protocol";
import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../worker-tool-executor";

export const digitalSignatureWorkerTimeoutMs = 30_000;

export class DigitalSignatureWorkerExecutor implements ToolExecutor<
  DigitalSignatureRequest,
  DigitalSignatureResult
> {
  execute(
    input: DigitalSignatureRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<DigitalSignatureResult>> {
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
      const finish = (result: ToolExecutionResult<DigitalSignatureResult>) => {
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
              message: "Signature operation exceeded the safe execution time.",
              path: "timeout",
            },
          }),
        digitalSignatureWorkerTimeoutMs,
      );
      worker.onmessage = (
        event: MessageEvent<WorkerToolResponse<DigitalSignatureResult>>,
      ) => {
        if (event.data.id === id) finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message:
              event.message || "The signature worker could not complete.",
            path: "worker",
          },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      options.onProgress?.({ phase: "processing", completed: 0, total: 1 });

      const workerInput: HashCryptoWorkerInput = {
        task: "digital-signature",
        request: input,
      };
      const message: WorkerToolRequest<HashCryptoWorkerInput> = {
        id,
        input: workerInput,
      };
      const transfers = [
        ...(input.data.kind === "file" ? [input.data.bytes.buffer] : []),
        ...(input.key.kind === "file" ? [input.key.bytes.buffer] : []),
      ];
      worker.postMessage(message, transfers);
    });
  }
}

export const digitalSignatureWorkerExecutor =
  new DigitalSignatureWorkerExecutor();
