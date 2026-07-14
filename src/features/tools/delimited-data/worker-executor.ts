import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  DelimitedWorkerInput,
  DelimitedWorkerOutput,
} from "@/lib/tools/delimited-data/types";
import type {
  DelimitedWorkerRequest,
  DelimitedWorkerResponse,
} from "./worker-messages";

function cancelledResult(): ToolExecutionResult<DelimitedWorkerOutput> {
  return {
    ok: false,
    error: { code: "CANCELLED", message: "Processing cancelled." },
  };
}

export class DelimitedWorkerExecutor implements ToolExecutor<
  DelimitedWorkerInput,
  DelimitedWorkerOutput
> {
  execute(
    input: DelimitedWorkerInput,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<DelimitedWorkerOutput>> {
    return new Promise((resolve) => {
      if (options.signal?.aborted) {
        resolve(cancelledResult());
        return;
      }

      const worker = new Worker(
        new URL("../../../workers/delimited-data.worker.ts", import.meta.url),
        { type: "module" },
      );
      const id = crypto.randomUUID();
      let settled = false;

      const finish = (result: ToolExecutionResult<DelimitedWorkerOutput>) => {
        if (settled) return;
        settled = true;
        worker.terminate();
        options.signal?.removeEventListener("abort", handleAbort);
        resolve(result);
      };

      const handleAbort = () => finish(cancelledResult());

      worker.onmessage = (event: MessageEvent<DelimitedWorkerResponse>) => {
        if (event.data.id === id) finish(event.data.result);
      };

      worker.onerror = (event) => {
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message:
              event.message ||
              "The delimited data worker could not complete the request.",
          },
        });
      };

      options.signal?.addEventListener("abort", handleAbort, { once: true });
      const request: DelimitedWorkerRequest = { id, input };
      worker.postMessage(request);
    });
  }
}

export const delimitedWorkerExecutor = new DelimitedWorkerExecutor();
