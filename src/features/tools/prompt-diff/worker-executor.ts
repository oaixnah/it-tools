import type {
  PromptDiffRequest,
  PromptDiffResult,
} from "@/lib/tools/ai-development/prompt-diff-types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const promptDiffWorkerTimeoutMs = 10_000;

export const promptDiffWorkerExecutor = createWorkerToolExecutor<
  PromptDiffRequest,
  PromptDiffResult
>({
  workerUrl: "/workers/ai-development.worker.js",
  timeoutMs: promptDiffWorkerTimeoutMs,
  label: "Prompt diff",
});
