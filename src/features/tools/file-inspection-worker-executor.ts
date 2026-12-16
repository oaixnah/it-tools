import type { FileInspectionWorkerRequest } from "@/lib/tools/file-inspection/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import {
  executeWorkerTask,
  workerCompleteProgress,
} from "@/lib/workers/executor";

export class FileInspectionWorkerExecutor<
  Input extends FileInspectionWorkerRequest,
  Output,
> implements ToolExecutor<Input, Output> {
  execute(
    input: Input,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<Output>> {
    return executeWorkerTask<Input, Output>(input, options, {
      worker: "file-inspection",
      initialProgress: { phase: "reading", completed: 0, total: 1 },
      completeProgress: workerCompleteProgress,
      timeoutPath: "timeout",
      workerError: {
        fallback:
          "The file inspection worker is unavailable. Open this tool online once before using it offline.",
        path: "worker",
      },
    });
  }
}
