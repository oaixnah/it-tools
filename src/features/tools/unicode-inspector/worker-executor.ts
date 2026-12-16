import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  UnicodeToolRequest,
  UnicodeToolResponse,
} from "@/lib/tools/unicode/types";
import { executeWorkerTask } from "@/lib/workers/executor";

export class UnicodeWorkerExecutor implements ToolExecutor<
  UnicodeToolRequest,
  UnicodeToolResponse
> {
  execute(
    input: UnicodeToolRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<UnicodeToolResponse>> {
    return executeWorkerTask<UnicodeToolRequest, UnicodeToolResponse>(
      input,
      options,
      {
        worker: "unicode",
        transfers: (input) =>
          input.kind === "detect-encoding" ? [input.bytes.buffer] : undefined,
        workerError: {
          fallback: "The Unicode worker could not complete the request.",
        },
      },
    );
  }
}

export const unicodeWorkerExecutor = new UnicodeWorkerExecutor();
