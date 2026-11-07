import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";

export interface WorkerToolRequest<Input> {
  id: string;
  input: Input;
}

export interface WorkerToolResponse<Output> {
  id: string;
  result: ToolExecutionResult<Output>;
}

export function createWorkerToolExecutor<Input, Output>({
  workerUrl,
  timeoutMs,
  label,
}: {
  workerUrl: string;
  timeoutMs: number;
  label: string;
}): ToolExecutor<Input, Output> {
  return {
    execute(
      input: Input,
      options: ToolExecutionOptions = {},
    ): Promise<ToolExecutionResult<Output>> {
      return new Promise((resolve) => {
        if (options.signal?.aborted) {
          resolve({
            ok: false,
            error: { code: "CANCELLED", message: "Processing cancelled." },
          });
          return;
        }
        const worker = new Worker(workerUrl, { type: "module" });
        const id = crypto.randomUUID();
        let settled = false;
        const finish = (result: ToolExecutionResult<Output>) => {
          if (settled) return;
          settled = true;
          if (result.ok) {
            options.onProgress?.({ phase: "complete", completed: 1, total: 1 });
          }
          window.clearTimeout(timer);
          worker.terminate();
          options.signal?.removeEventListener("abort", handleAbort);
          resolve(result);
        };
        const handleAbort = () =>
          finish({
            ok: false,
            error: { code: "CANCELLED", message: "Processing cancelled." },
          });
        const timer = window.setTimeout(
          () =>
            finish({
              ok: false,
              error: {
                code: "LIMIT_EXCEEDED",
                message: `${label} exceeded the safe execution time.`,
              },
            }),
          timeoutMs,
        );
        worker.onmessage = (
          event: MessageEvent<WorkerToolResponse<Output>>,
        ) => {
          if (event.data.id === id) finish(event.data.result);
        };
        worker.onerror = (event) =>
          finish({
            ok: false,
            error: {
              code: "INTERNAL_ERROR",
              message: event.message || `${label} could not complete.`,
            },
          });
        options.signal?.addEventListener("abort", handleAbort, { once: true });
        options.onProgress?.({ phase: "processing", completed: 0, total: 1 });
        const request: WorkerToolRequest<Input> = { id, input };
        worker.postMessage(request);
      });
    },
  };
}
