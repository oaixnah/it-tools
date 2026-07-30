import type {
  PromptDiffRequest,
  PromptDiffResult,
} from "@/lib/tools/ai-development/prompt-diff-types";
import {
  aiDevelopmentWorkerUrl,
  promptDiffWorkerTimeoutMs as governedPromptDiffWorkerTimeoutMs,
} from "@/lib/tools/ai-development/module-contract";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const promptDiffWorkerTimeoutMs = governedPromptDiffWorkerTimeoutMs;

export const promptDiffWorkerExecutor = createWorkerToolExecutor<
  PromptDiffRequest,
  PromptDiffResult
>({
  workerUrl: aiDevelopmentWorkerUrl,
  timeoutMs: promptDiffWorkerTimeoutMs,
  label: "Prompt diff",
});
