import type {
  TokenizerRequest,
  TokenizerResult,
} from "@/lib/tools/ai-development/tokenizer-types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const tokenizerWorkerTimeoutMs = 30_000;

export const tokenizerWorkerExecutor = createWorkerToolExecutor<
  TokenizerRequest,
  TokenizerResult
>({
  workerUrl: "/workers/ai-development.worker.js",
  timeoutMs: tokenizerWorkerTimeoutMs,
  label: "LLM token counting",
});
