import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type { TextToolRequest, TextToolResponse } from "@/lib/tools/text/types";
import type { TextWorkerRequest, TextWorkerResponse } from "./worker-messages";

function cancelledResult(): ToolExecutionResult<TextToolResponse> {
  return {
    ok: false,
    error: { code: "CANCELLED", message: "Processing cancelled." },
  };
}

export class TextWorkerExecutor implements ToolExecutor<
  TextToolRequest,
  TextToolResponse
> {
  execute(
    input: TextToolRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<TextToolResponse>> {
    return new Promise((resolve) => {
      if (options.signal?.aborted) {
        resolve(cancelledResult());
        return;
      }
      const worker = new Worker("/workers/text.worker.js", { type: "module" });
      const id = crypto.randomUUID();
      let settled = false;
      const finish = (result: ToolExecutionResult<TextToolResponse>) => {
        if (settled) return;
        settled = true;
        worker.terminate();
        options.signal?.removeEventListener("abort", handleAbort);
        resolve(result);
      };
      const handleAbort = () => finish(cancelledResult());
      worker.onmessage = (event: MessageEvent<TextWorkerResponse>) => {
        if (event.data.id === id) finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message:
              event.message ||
              "The text worker could not complete the request.",
          },
        });
      options.signal?.addEventListener("abort", handleAbort, { once: true });
      const request: TextWorkerRequest = { id, input };
      worker.postMessage(request);
    });
  }
}

export const textWorkerExecutor = new TextWorkerExecutor();
