import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  DelimitedWorkerInput,
  DelimitedWorkerOutput,
} from "@/lib/tools/delimited-data/types";
import { executeWorkerTask } from "@/lib/workers/executor";

export class DelimitedWorkerExecutor implements ToolExecutor<
  DelimitedWorkerInput,
  DelimitedWorkerOutput
> {
  execute(
    input: DelimitedWorkerInput,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<DelimitedWorkerOutput>> {
    return executeWorkerTask<DelimitedWorkerInput, DelimitedWorkerOutput>(
      input,
      options,
      {
        worker: "delimited-data",
        workerError: {
          fallback: "The delimited data worker could not complete the request.",
        },
      },
    );
  }
}

export const delimitedWorkerExecutor = new DelimitedWorkerExecutor();
