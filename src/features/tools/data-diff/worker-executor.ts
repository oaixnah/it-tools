import type {
  DataDiffInput,
  DataDiffOutput,
} from "@/lib/tools/data-diff/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import { executeWorkerTask } from "@/lib/workers/executor";

export class DataDiffWorkerExecutor implements ToolExecutor<
  DataDiffInput,
  DataDiffOutput
> {
  execute(
    input: DataDiffInput,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<DataDiffOutput>> {
    return executeWorkerTask<DataDiffInput, DataDiffOutput>(input, options, {
      worker: "data-diff",
      workerError: {
        fallback: "The data diff worker could not complete the request.",
      },
    });
  }
}

export const dataDiffWorkerExecutor = new DataDiffWorkerExecutor();
