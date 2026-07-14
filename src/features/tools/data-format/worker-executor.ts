import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  DataTransformInput,
  DataTransformOutput,
} from "@/lib/tools/data-format/types";
import type { DataWorkerRequest, DataWorkerResponse } from "./worker-messages";

function cancelledResult(): ToolExecutionResult<DataTransformOutput> {
  return {
    ok: false,
    error: { code: "CANCELLED", message: "Processing cancelled." },
  };
}

export class DataWorkerExecutor implements ToolExecutor<
  DataTransformInput,
  DataTransformOutput
> {
  execute(
    input: DataTransformInput,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<DataTransformOutput>> {
    return new Promise((resolve) => {
      if (options.signal?.aborted) {
        resolve(cancelledResult());
        return;
      }

      const worker = new Worker(
        new URL("../../../workers/data-transform.worker.ts", import.meta.url),
        { type: "module" },
      );
      const id = crypto.randomUUID();
      let settled = false;

      const finish = (result: ToolExecutionResult<DataTransformOutput>) => {
        if (settled) return;
        settled = true;
        worker.terminate();
        options.signal?.removeEventListener("abort", handleAbort);
        resolve(result);
      };

      const handleAbort = () => finish(cancelledResult());

      worker.onmessage = (event: MessageEvent<DataWorkerResponse>) => {
        if (event.data.id === id) finish(event.data.result);
      };

      worker.onerror = (event) => {
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message:
              event.message ||
              "The data worker could not complete the request.",
          },
        });
      };

      options.signal?.addEventListener("abort", handleAbort, { once: true });

      const request: DataWorkerRequest = { id, input };
      worker.postMessage(request);
    });
  }
}

export const dataWorkerExecutor = new DataWorkerExecutor();
