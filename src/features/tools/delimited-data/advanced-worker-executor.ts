import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type { TabularTask, TabularTaskOutput } from "@/lib/tools/tabular/types";
import type {
  AdvancedTableWorkerRequest,
  AdvancedTableWorkerResponse,
} from "./advanced-worker-messages";

const cancelled = (): ToolExecutionResult<TabularTaskOutput> => ({
  ok: false,
  error: { code: "CANCELLED", message: "Processing cancelled." },
});

export class AdvancedTableWorkerExecutor implements ToolExecutor<
  TabularTask,
  TabularTaskOutput
> {
  execute(task: TabularTask, options: ToolExecutionOptions = {}) {
    return new Promise<ToolExecutionResult<TabularTaskOutput>>((resolve) => {
      if (options.signal?.aborted) return resolve(cancelled());
      const worker = new Worker(
        new URL("../../../workers/tabular.worker.ts", import.meta.url),
        { type: "module" },
      );
      const id = crypto.randomUUID();
      let done = false;
      const finish = (result: ToolExecutionResult<TabularTaskOutput>) => {
        if (done) return;
        done = true;
        worker.terminate();
        options.signal?.removeEventListener("abort", abort);
        resolve(result);
      };
      const abort = () => finish(cancelled());
      worker.onmessage = (event: MessageEvent<AdvancedTableWorkerResponse>) => {
        if (event.data.id !== id) return;
        if ("progress" in event.data) options.onProgress?.(event.data.progress);
        else finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: { code: "INTERNAL_ERROR", message: event.message },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      const request: AdvancedTableWorkerRequest = { id, task };
      worker.postMessage(request);
    });
  }
}

export const advancedTableWorkerExecutor = new AdvancedTableWorkerExecutor();
