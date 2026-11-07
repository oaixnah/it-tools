import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  UnicodeToolRequest,
  UnicodeToolResponse,
} from "@/lib/tools/unicode/types";
import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../worker-tool-executor";

export class UnicodeWorkerExecutor implements ToolExecutor<
  UnicodeToolRequest,
  UnicodeToolResponse
> {
  execute(
    input: UnicodeToolRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<UnicodeToolResponse>> {
    return new Promise((resolve) => {
      if (options.signal?.aborted) {
        resolve({
          ok: false,
          error: { code: "CANCELLED", message: "Processing cancelled." },
        });
        return;
      }
      const worker = new Worker("/workers/unicode.worker.js", {
        type: "module",
      });
      const id = crypto.randomUUID();
      let settled = false;
      const finish = (result: ToolExecutionResult<UnicodeToolResponse>) => {
        if (settled) return;
        settled = true;
        worker.terminate();
        options.signal?.removeEventListener("abort", abort);
        resolve(result);
      };
      const abort = () =>
        finish({
          ok: false,
          error: { code: "CANCELLED", message: "Processing cancelled." },
        });
      worker.onmessage = (
        event: MessageEvent<WorkerToolResponse<UnicodeToolResponse>>,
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
              "The Unicode worker could not complete the request.",
          },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      const message: WorkerToolRequest<UnicodeToolRequest> = { id, input };
      if (input.kind === "detect-encoding") {
        worker.postMessage(message, [input.bytes.buffer]);
      } else {
        worker.postMessage(message);
      }
    });
  }
}

export const unicodeWorkerExecutor = new UnicodeWorkerExecutor();
