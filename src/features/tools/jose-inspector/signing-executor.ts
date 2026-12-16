import type {
  JoseSigningRequest,
  JoseSigningResult,
} from "@/lib/tools/jws-signing/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import {
  executeWorkerTask,
  workerCompleteProgress,
} from "@/lib/workers/executor";

export const joseSigningTimeoutMs = 30_000;

export class JoseSigningWorkerExecutor implements ToolExecutor<
  JoseSigningRequest,
  JoseSigningResult
> {
  execute(
    input: JoseSigningRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<JoseSigningResult>> {
    return executeWorkerTask<JoseSigningRequest, JoseSigningResult>(
      input,
      options,
      {
        worker: "jws-signing",
        request: (input, id) => ({
          id,
          input: { task: "jws-signing", request: input },
        }),
        transfers: (input) => [
          ...(input.payload.kind === "file"
            ? [input.payload.bytes.buffer]
            : []),
          ...(input.key.kind === "file" ? [input.key.bytes.buffer] : []),
        ],
        initialProgress: { phase: "signing", completed: 0, total: 1 },
        completeProgress: workerCompleteProgress,
        timeoutPath: "timeout",
        workerError: {
          fallback: "The JWS signing worker could not complete.",
          path: "worker",
        },
      },
    );
  }
}

export const joseSigningWorkerExecutor = new JoseSigningWorkerExecutor();
