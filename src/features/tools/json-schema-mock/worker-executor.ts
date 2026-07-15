import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  SchemaToolInput,
  SchemaToolOutput,
} from "@/lib/tools/schema/types";
import type {
  SchemaWorkerRequest,
  SchemaWorkerResponse,
} from "./worker-messages";

const cancelled = (): ToolExecutionResult<SchemaToolOutput> => ({
  ok: false,
  error: { code: "CANCELLED", message: "Processing cancelled." },
});

export class SchemaWorkerExecutor implements ToolExecutor<
  SchemaToolInput,
  SchemaToolOutput
> {
  execute(input: SchemaToolInput, options: ToolExecutionOptions = {}) {
    return new Promise<ToolExecutionResult<SchemaToolOutput>>((resolve) => {
      if (options.signal?.aborted) return resolve(cancelled());
      const worker = new Worker(
        new URL("../../../workers/schema.worker.ts", import.meta.url),
        { type: "module" },
      );
      const id = crypto.randomUUID();
      let done = false;
      const finish = (result: ToolExecutionResult<SchemaToolOutput>) => {
        if (done) return;
        done = true;
        worker.terminate();
        options.signal?.removeEventListener("abort", abort);
        resolve(result);
      };
      const abort = () => finish(cancelled());
      worker.onmessage = (event: MessageEvent<SchemaWorkerResponse>) => {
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
      const request: SchemaWorkerRequest = { id, input };
      worker.postMessage(request);
    });
  }
}

export const schemaWorkerExecutor = new SchemaWorkerExecutor();
