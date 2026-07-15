import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type { CodegenInput, CodegenOutput } from "@/lib/tools/codegen/types";
import type {
  CodegenWorkerRequest,
  CodegenWorkerResponse,
} from "./worker-messages";
export class CodegenWorkerExecutor implements ToolExecutor<
  CodegenInput,
  CodegenOutput
> {
  execute(input: CodegenInput, options: ToolExecutionOptions = {}) {
    return new Promise<ToolExecutionResult<CodegenOutput>>((resolve) => {
      const worker = new Worker(
        new URL("../../../workers/codegen.worker.ts", import.meta.url),
        { type: "module" },
      );
      const id = crypto.randomUUID();
      let done = false;
      const finish = (result: ToolExecutionResult<CodegenOutput>) => {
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
      worker.onmessage = (event: MessageEvent<CodegenWorkerResponse>) => {
        if (event.data.id === id) finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: { code: "INTERNAL_ERROR", message: event.message },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      const request: CodegenWorkerRequest = { id, input };
      worker.postMessage(request);
    });
  }
}
export const codegenWorkerExecutor = new CodegenWorkerExecutor();
