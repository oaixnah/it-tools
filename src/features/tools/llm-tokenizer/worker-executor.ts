import type {
  TokenizerRequest,
  TokenizerResult,
} from "@/lib/tools/ai-development/tokenizer-types";
import {
  aiDevelopmentWorkerTimeoutMs,
  aiDevelopmentWorkerUrl,
} from "@/lib/tools/ai-development/module-contract";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const tokenizerWorkerTimeoutMs = aiDevelopmentWorkerTimeoutMs;

export const tokenizerWorkerExecutor = createWorkerToolExecutor<
  TokenizerRequest,
  TokenizerResult
>({
  workerUrl: aiDevelopmentWorkerUrl,
  timeoutMs: tokenizerWorkerTimeoutMs,
  label: "LLM token counting",
});
