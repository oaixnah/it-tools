import { init, Tiktoken } from "@dqbd/tiktoken/lite/init";
import o200kBase from "@dqbd/tiktoken/encoders/o200k_base";

import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { executePromptDiff } from "../lib/tools/ai-development/prompt-diff";
import type { PromptDiffRequest } from "../lib/tools/ai-development/prompt-diff-types";
import { analyzePlainTextTokens } from "../lib/tools/ai-development/tokenizer";
import type {
  TokenizerRequest,
  TokenizerResult,
} from "../lib/tools/ai-development/tokenizer-types";
import type { ToolExecutionResult } from "../lib/tools/types";

let encoderPromise: Promise<Tiktoken> | undefined;

function isPromptDiffRequest(
  input: TokenizerRequest | PromptDiffRequest,
): input is PromptDiffRequest {
  return (input as Partial<PromptDiffRequest>).task === "prompt-diff";
}

function getEncoder() {
  encoderPromise ??= init(async (imports) => {
    const response = await fetch("/workers/tiktoken_bg.wasm");
    if (!response.ok) throw new Error("Tokenizer runtime is unavailable.");
    return WebAssembly.instantiate(await response.arrayBuffer(), imports);
  }).then(
    () =>
      new Tiktoken(
        o200kBase.bpe_ranks,
        o200kBase.special_tokens,
        o200kBase.pat_str,
      ),
  );
  return encoderPromise;
}

registerWorkerHandler(
  "ai-development",
  async (
    { input }: WorkerToolRequest<TokenizerRequest | PromptDiffRequest>,
    { postResponse },
  ) => {
    if (isPromptDiffRequest(input)) {
      postResponse(executePromptDiff(input));
      return;
    }

    let result: ToolExecutionResult<TokenizerResult>;
    try {
      const encoder = await getEncoder();
      result = analyzePlainTextTokens(
        input,
        (text) => encoder.encode_ordinary(text).length,
      );
    } catch {
      result = {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "The local tokenizer runtime could not start.",
          path: "worker",
        },
      };
    }
    postResponse(result);
  },
);
