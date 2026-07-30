import type { ToolExecutionResult } from "../types";
import type { OpenAiModelId, OpenAiTokenizerEncoding } from "./types";

export const tokenizerMaxUtf8Bytes = 1_048_576;

export interface TokenizerRequest {
  text: string;
  modelId: string;
}

export interface TokenizerResult {
  version: 1;
  modelId: OpenAiModelId;
  modelLabel: string;
  encoding: OpenAiTokenizerEncoding;
  scope: "plain-text-only";
  catalogAsOf: string;
  tokenCount: number;
  characterCount: number;
  utf8ByteCount: number;
  contextWindow: number;
  remainingContextTokens: number;
  contextUsedPercent: number;
  maxOutputTokens: number;
}

export type TokenizerExecutionResult = ToolExecutionResult<TokenizerResult>;
