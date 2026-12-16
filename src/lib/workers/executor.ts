import type {
  ToolError,
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
  ToolProgress,
} from "@/lib/tools/types";

import { getWorkerManifestEntry, type WorkerProfileName } from "./manifest.mjs";
import type { WorkerResponseMessage, WorkerToolRequest } from "./protocol";

export const workerProcessingProgress: ToolProgress = {
  phase: "processing",
  completed: 0,
  total: 1,
};

export const workerCompleteProgress: ToolProgress = {
  phase: "complete",
  completed: 1,
  total: 1,
};

export interface WorkerTaskRuntime<Input> {
  worker: WorkerProfileName;
  timeout?: false;
  timeoutCode?: ToolError["code"];
  timeoutPath?: string;
  timeoutMessage?: (label: string) => string;
  initialProgress?: ToolProgress | ((input: Input) => ToolProgress);
  completeProgress?: ToolProgress;
  request?: (input: Input, id: string) => unknown;
  transfers?: (input: Input) => Transferable[] | undefined;
  workerError?: {
    fallback?: string;
    path?: string;
    mapMessage?: (eventMessage: string) => string;
  };
}

interface ResolvedWorkerTaskRuntime<Input> extends Omit<
  WorkerTaskRuntime<Input>,
  "worker" | "timeout"
> {
  url: string;
  timeoutMs: number | null;
  label: string;
}

export type WorkerToolExecutorConfig =
  | { worker: WorkerProfileName }
  | { workerUrl: string; timeoutMs: number; label: string };

function cancelledResult<Output>(): ToolExecutionResult<Output> {
  return {
    ok: false,
    error: { code: "CANCELLED", message: "Processing cancelled." },
  };
}

function runResolvedWorkerTask<Input, Output>(
  input: Input,
  options: ToolExecutionOptions,
  runtime: ResolvedWorkerTaskRuntime<Input>,
): Promise<ToolExecutionResult<Output>> {
  return new Promise((resolve) => {
    if (options.signal?.aborted) {
      resolve(cancelledResult());
      return;
    }

    const worker = new Worker(runtime.url, { type: "module" });
    const id = crypto.randomUUID();
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (result: ToolExecutionResult<Output>) => {
      if (settled) return;
      settled = true;
      if (result.ok && runtime.completeProgress) {
        options.onProgress?.(runtime.completeProgress);
      }
      if (timer !== undefined) {
        globalThis.clearTimeout(timer);
      }
      worker.terminate();
      options.signal?.removeEventListener("abort", handleAbort);
      resolve(result);
    };

    const handleAbort = () => finish(cancelledResult());

    if (runtime.timeoutMs !== null) {
      timer = globalThis.setTimeout(() => {
        const message = runtime.timeoutMessage
          ? runtime.timeoutMessage(runtime.label)
          : `${runtime.label} exceeded the safe execution time.`;
        const error: ToolError = {
          code: runtime.timeoutCode ?? "LIMIT_EXCEEDED",
          message,
        };
        if (runtime.timeoutPath !== undefined) {
          error.path = runtime.timeoutPath;
        }
        finish({ ok: false, error });
      }, runtime.timeoutMs);
    }

    worker.onmessage = (event: MessageEvent<unknown>) => {
      const data = event.data as WorkerResponseMessage<Output> | undefined;
      if (!data || data.id !== id) return;
      if ("progress" in data) {
        options.onProgress?.(data.progress);
        return;
      }
      if ("result" in data) {
        finish(data.result);
      }
    };

    worker.onerror = (event) => {
      const eventMessage = event.message ?? "";
      const message = runtime.workerError?.mapMessage
        ? runtime.workerError.mapMessage(eventMessage)
        : eventMessage ||
          runtime.workerError?.fallback ||
          `${runtime.label} could not complete.`;
      const error: ToolError = { code: "INTERNAL_ERROR", message };
      if (runtime.workerError?.path !== undefined) {
        error.path = runtime.workerError.path;
      }
      finish({ ok: false, error });
    };

    options.signal?.addEventListener("abort", handleAbort, { once: true });

    const initialProgress =
      typeof runtime.initialProgress === "function"
        ? runtime.initialProgress(input)
        : runtime.initialProgress;
    if (initialProgress) {
      options.onProgress?.(initialProgress);
    }

    const request: unknown = runtime.request
      ? runtime.request(input, id)
      : ({ id, input } satisfies WorkerToolRequest<Input>);
    const transfers = runtime.transfers?.(input);
    if (transfers === undefined) {
      worker.postMessage(request);
    } else {
      worker.postMessage(request, transfers);
    }
  });
}

export function executeWorkerTask<Input, Output>(
  input: Input,
  options: ToolExecutionOptions,
  config: WorkerTaskRuntime<Input>,
): Promise<ToolExecutionResult<Output>> {
  const entry = getWorkerManifestEntry(config.worker);
  const { timeout, ...rest } = config;
  return runResolvedWorkerTask(input, options, {
    ...rest,
    url: entry.url,
    timeoutMs: timeout === false ? null : entry.timeoutMs,
    label: entry.label,
  });
}

export function createWorkerToolExecutor<Input, Output>(
  config: WorkerToolExecutorConfig,
): ToolExecutor<Input, Output> {
  return {
    execute(
      input: Input,
      options: ToolExecutionOptions = {},
    ): Promise<ToolExecutionResult<Output>> {
      const sharedRuntime = {
        initialProgress: workerProcessingProgress,
        completeProgress: workerCompleteProgress,
      };
      if ("worker" in config) {
        return executeWorkerTask<Input, Output>(input, options, {
          worker: config.worker,
          ...sharedRuntime,
        });
      }
      return runResolvedWorkerTask<Input, Output>(input, options, {
        url: config.workerUrl,
        timeoutMs: config.timeoutMs,
        label: config.label,
        ...sharedRuntime,
      });
    },
  };
}
