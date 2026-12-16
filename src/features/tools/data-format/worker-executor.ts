import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  DataTransformInput,
  DataTransformOutput,
} from "@/lib/tools/data-format/types";
import { executeWorkerTask } from "@/lib/workers/executor";

export class DataWorkerExecutor implements ToolExecutor<
  DataTransformInput,
  DataTransformOutput
> {
  execute(
    input: DataTransformInput,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<DataTransformOutput>> {
    return executeWorkerTask<DataTransformInput, DataTransformOutput>(
      input,
      options,
      {
        worker: "data-transform",
        workerError: {
          fallback: "The data worker could not complete the request.",
        },
      },
    );
  }
}

export const dataWorkerExecutor = new DataWorkerExecutor();
