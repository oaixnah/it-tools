import {
  getOpenAiTextModel,
  isOpenAiModelId,
  openAiModelCatalog,
} from "./catalog";
import {
  tokenizerMaxUtf8Bytes,
  type TokenizerExecutionResult,
  type TokenizerRequest,
} from "./tokenizer-types";

export type PlainTextTokenCounter = (text: string) => number;

export function analyzePlainTextTokens(
  request: TokenizerRequest,
  countTokens: PlainTextTokenCounter,
): TokenizerExecutionResult {
  if (!request.text.length) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Enter plain text to count.",
        path: "text",
      },
    };
  }
  if (!isOpenAiModelId(request.modelId)) {
    return {
      ok: false,
      error: {
        code: "UNSUPPORTED_VALUE",
        message: "Choose a model from the versioned OpenAI catalog.",
        path: "modelId",
      },
    };
  }

  const utf8ByteCount = new TextEncoder().encode(request.text).length;
  if (utf8ByteCount > tokenizerMaxUtf8Bytes) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: "Plain text must not exceed 1 MiB of UTF-8 data.",
        path: "text",
      },
    };
  }

  try {
    const tokenCount = countTokens(request.text);
    if (!Number.isSafeInteger(tokenCount) || tokenCount < 0) {
      throw new Error("Tokenizer returned an invalid token count.");
    }
    const model = getOpenAiTextModel(request.modelId);
    return {
      ok: true,
      value: {
        version: 1,
        modelId: model.id,
        modelLabel: model.label,
        encoding: openAiModelCatalog.tokenizer.encoding,
        scope: openAiModelCatalog.tokenizer.scope,
        catalogAsOf: openAiModelCatalog.asOf,
        tokenCount,
        characterCount: Array.from(request.text).length,
        utf8ByteCount,
        contextWindow: model.contextWindow,
        remainingContextTokens: Math.max(0, model.contextWindow - tokenCount),
        contextUsedPercent: (tokenCount / model.contextWindow) * 100,
        maxOutputTokens: model.maxOutputTokens,
      },
    };
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "The local tokenizer could not count this text.",
        path: "tokenizer",
      },
    };
  }
}
