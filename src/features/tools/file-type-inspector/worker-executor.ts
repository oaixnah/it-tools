import type {
  FileInspectionWorkerRequest,
  FileTypeInspectionResult,
  FileTypeWorkerRequest,
} from "@/lib/tools/file-inspection/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../worker-tool-executor";

export const fileInspectionWorkerTimeoutMs = 30_000;

export class FileInspectionWorkerExecutor<
  Input extends FileInspectionWorkerRequest = FileTypeWorkerRequest,
  Output = FileTypeInspectionResult,
> implements ToolExecutor<Input, Output> {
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
      const worker = new Worker("/workers/file-inspection.worker.js", {
        type: "module",
      });
      const id = crypto.randomUUID();
      let settled = false;
      const finish = (result: ToolExecutionResult<Output>) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        worker.terminate();
        options.signal?.removeEventListener("abort", abort);
        if (result.ok)
          options.onProgress?.({ phase: "complete", completed: 1, total: 1 });
        resolve(result);
      };
      const abort = () =>
        finish({
          ok: false,
          error: { code: "CANCELLED", message: "Processing cancelled." },
        });
      const timer = globalThis.setTimeout(
        () =>
          finish({
            ok: false,
            error: {
              code: "LIMIT_EXCEEDED",
              message: "File inspection exceeded the safe execution time.",
              path: "timeout",
            },
          }),
        fileInspectionWorkerTimeoutMs,
      );
      worker.onmessage = (event: MessageEvent<WorkerToolResponse<Output>>) => {
        if (event.data.id === id) finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message:
              event.message ||
              "The file inspection worker is unavailable. Open this tool online once before using it offline.",
            path: "worker",
          },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      options.onProgress?.({ phase: "reading", completed: 0, total: 1 });
      const message: WorkerToolRequest<Input> = { id, input };
      worker.postMessage(message);
    });
  }
}

export const fileInspectionWorkerExecutor = new FileInspectionWorkerExecutor();
