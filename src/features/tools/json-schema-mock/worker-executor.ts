import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  SchemaToolInput,
  SchemaToolOutput,
} from "@/lib/tools/schema/types";
import { executeWorkerTask } from "@/lib/workers/executor";

export class SchemaWorkerExecutor implements ToolExecutor<
  SchemaToolInput,
  SchemaToolOutput
> {
  execute(
    input: SchemaToolInput,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<SchemaToolOutput>> {
    return executeWorkerTask<SchemaToolInput, SchemaToolOutput>(
      input,
      options,
      {
        worker: "schema",
        workerError: { mapMessage: (message) => message },
      },
    );
  }
}

export const schemaWorkerExecutor = new SchemaWorkerExecutor();
