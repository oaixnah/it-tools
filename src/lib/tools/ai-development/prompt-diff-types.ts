import type {
  TextDiffGranularity,
  TextDiffSegment,
  TextDiffSummary,
} from "../text-diff/types";
import { aiDevelopmentMaxUtf8Bytes } from "./module-contract";

export const promptDiffMaxUtf8BytesPerSide = aiDevelopmentMaxUtf8Bytes;

export interface PromptDiffRequest {
  task: "prompt-diff";
  left: string;
  right: string;
  granularity: TextDiffGranularity;
  ignoreWhitespace: boolean;
  normalizeLineEndings: boolean;
}

export interface PromptDiffTextMetrics {
  characters: number;
  utf8Bytes: number;
  lines: number;
}

export interface PromptDiffResult {
  version: 1;
  segments: TextDiffSegment[];
  summary: TextDiffSummary;
  left: PromptDiffTextMetrics;
  right: PromptDiffTextMetrics;
  options: {
    granularity: TextDiffGranularity;
    ignoreWhitespace: boolean;
    normalizeLineEndings: boolean;
  };
  reportJson: string;
}
