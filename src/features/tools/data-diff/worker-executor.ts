import type {
  DataDiffInput,
  DataDiffOutput,
} from "@/lib/tools/data-diff/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  DataDiffWorkerRequest,
  DataDiffWorkerResponse,
} from "./worker-messages";

function cancelledResult(): ToolExecutionResult<DataDiffOutput> {
  return {
    ok: false,
    error: { code: "CANCELLED", message: "Processing cancelled." },
  };
}

export class DataDiffWorkerExecutor implements ToolExecutor<
  DataDiffInput,
  DataDiffOutput
> {
  execute(
    input: DataDiffInput,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<DataDiffOutput>> {
    return new Promise((resolve) => {
      if (options.signal?.aborted) {
        resolve(cancelledResult());
        return;
      }

      const worker = new Worker(
        new URL("../../../workers/data-diff.worker.ts", import.meta.url),
        { type: "module" },
      );
      const id = crypto.randomUUID();
      let settled = false;

      const finish = (result: ToolExecutionResult<DataDiffOutput>) => {
        if (settled) return;
        settled = true;
        worker.terminate();
        options.signal?.removeEventListener("abort", handleAbort);
        resolve(result);
      };

      const handleAbort = () => finish(cancelledResult());

      worker.onmessage = (event: MessageEvent<DataDiffWorkerResponse>) => {
        if (event.data.id === id) finish(event.data.result);
      };

      worker.onerror = (event) => {
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message:
              event.message ||
              "The data diff worker could not complete the request.",
          },
        });
      };

      options.signal?.addEventListener("abort", handleAbort, { once: true });
      const request: DataDiffWorkerRequest = { id, input };
      worker.postMessage(request);
    });
  }
}

export const dataDiffWorkerExecutor = new DataDiffWorkerExecutor();
