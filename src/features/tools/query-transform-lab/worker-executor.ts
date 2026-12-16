import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  ExpressionInput,
  ExpressionOutput,
} from "@/lib/tools/expression/types";
import { executeWorkerTask } from "@/lib/workers/executor";

export class ExpressionWorkerExecutor implements ToolExecutor<
  ExpressionInput,
  ExpressionOutput
> {
  execute(
    input: ExpressionInput,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<ExpressionOutput>> {
    return executeWorkerTask<ExpressionInput, ExpressionOutput>(
      input,
      options,
      {
        worker: "expression",
        workerError: { mapMessage: (message) => message },
      },
    );
  }
}

export const expressionWorkerExecutor = new ExpressionWorkerExecutor();
