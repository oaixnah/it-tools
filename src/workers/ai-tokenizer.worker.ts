import { init, Tiktoken } from "@dqbd/tiktoken/lite/init";
import o200kBase from "@dqbd/tiktoken/encoders/o200k_base";

import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { analyzePlainTextTokens } from "../lib/tools/ai-development/tokenizer";
import type {
  TokenizerRequest,
  TokenizerResult,
} from "../lib/tools/ai-development/tokenizer-types";

let encoderPromise: Promise<Tiktoken> | undefined;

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

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<TokenizerRequest>>,
) => {
  let result: WorkerToolResponse<TokenizerResult>["result"];
  try {
    const encoder = await getEncoder();
    result = analyzePlainTextTokens(
      event.data.input,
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
  const response: WorkerToolResponse<TokenizerResult> = {
    id: event.data.id,
    result,
  };
  self.postMessage(response);
};

export {};
