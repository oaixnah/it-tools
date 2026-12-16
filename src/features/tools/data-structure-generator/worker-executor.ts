import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type { CodegenInput, CodegenOutput } from "@/lib/tools/codegen/types";
import { executeWorkerTask } from "@/lib/workers/executor";

export class CodegenWorkerExecutor implements ToolExecutor<
  CodegenInput,
  CodegenOutput
> {
  execute(
    input: CodegenInput,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<CodegenOutput>> {
    return executeWorkerTask<CodegenInput, CodegenOutput>(input, options, {
      worker: "codegen",
      workerError: { mapMessage: (message) => message },
    });
  }
}

export const codegenWorkerExecutor = new CodegenWorkerExecutor();
