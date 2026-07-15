import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  ExpressionInput,
  ExpressionOutput,
} from "@/lib/tools/expression/types";
import type {
  ExpressionWorkerRequest,
  ExpressionWorkerResponse,
} from "./worker-messages";
export class ExpressionWorkerExecutor implements ToolExecutor<
  ExpressionInput,
  ExpressionOutput
> {
  execute(input: ExpressionInput, options: ToolExecutionOptions = {}) {
    return new Promise<ToolExecutionResult<ExpressionOutput>>((resolve) => {
      const worker = new Worker(
        new URL("../../../workers/expression.worker.ts", import.meta.url),
        { type: "module" },
      );
      const id = crypto.randomUUID();
      let done = false;
      const finish = (result: ToolExecutionResult<ExpressionOutput>) => {
        if (done) return;
        done = true;
        worker.terminate();
        options.signal?.removeEventListener("abort", abort);
        resolve(result);
      };
      const abort = () =>
        finish({
          ok: false,
          error: { code: "CANCELLED", message: "Processing cancelled." },
        });
      if (options.signal?.aborted) return abort();
      worker.onmessage = (event: MessageEvent<ExpressionWorkerResponse>) => {
        if (event.data.id === id) finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: { code: "INTERNAL_ERROR", message: event.message },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      const request: ExpressionWorkerRequest = { id, input };
      worker.postMessage(request);
    });
  }
}
export const expressionWorkerExecutor = new ExpressionWorkerExecutor();
