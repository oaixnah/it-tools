import type { OpenAiModelId } from "./types";

export type TokenCostModelSelection = OpenAiModelId | "all";

export interface TokenCostRequest {
  model: TokenCostModelSelection | string;
  uncachedInputTokens: number;
  cachedInputTokens: number;
  cacheWriteInputTokens: number;
  outputTokens: number;
}

export interface TokenCostCounts {
  uncachedInput: number;
  cachedInput: number;
  cacheWriteInput: number;
  output: number;
  totalInput: number;
  total: number;
}

export interface TokenCostRates {
  uncachedInput: number;
  cachedInput: number;
  cacheWriteInput: number;
  output: number;
}

export interface TokenCostAmounts {
  uncachedInput: string;
  cachedInput: string;
  cacheWriteInput: string;
  output: string;
  total: string;
}

export interface TokenCostEstimate {
  modelId: OpenAiModelId;
  modelLabel: string;
  contextWindow: number;
  maxOutputTokens: number;
  longContextApplied: boolean;
  effectiveRatesUsdPerMillionTokens: TokenCostRates;
  estimatedCostUsd: TokenCostAmounts;
}

export interface TokenCostResult {
  version: 1;
  catalogAsOf: string;
  currency: "USD";
  priceUnitTokens: 1_000_000;
  counts: TokenCostCounts;
  estimates: TokenCostEstimate[];
  reportJson: string;
  reportCsv: string;
}
