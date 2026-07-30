export type OpenAiModelId = "gpt-5.6-sol" | "gpt-5.6-terra" | "gpt-5.6-luna";

export type OpenAiTokenizerEncoding = "o200k_base";

export interface OpenAiLongContextPricing {
  inputThresholdExclusive: number;
  inputMultiplier: number;
  outputMultiplier: number;
}

export interface OpenAiTextPricing {
  input: number;
  cachedInput: number;
  output: number;
  cacheWriteMultiplier: number;
  longContext: OpenAiLongContextPricing;
}

export interface OpenAiTextModel {
  id: OpenAiModelId;
  label: string;
  contextWindow: number;
  maxOutputTokens: number;
  pricing: OpenAiTextPricing;
}

export interface OpenAiModelCatalog {
  schemaVersion: 1;
  provider: "openai";
  asOf: string;
  currency: "USD";
  priceUnitTokens: 1_000_000;
  sources: {
    tokenCounting: string;
    models: readonly string[];
  };
  tokenizer: {
    package: "@dqbd/tiktoken";
    version: "1.0.22";
    encoding: OpenAiTokenizerEncoding;
    scope: "plain-text-only";
    exactRequestCounting: "openai-input-token-count-api";
    unknownModel: "reject";
  };
  models: readonly OpenAiTextModel[];
}
