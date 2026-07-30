import type { ToolWarning } from "../types";

export const promptVariableMaxUtf8Bytes = 1_048_576;
export const promptVariableMaxRenderedUtf8Bytes = 1_048_576;
export const promptVariableMaxEntries = 256;
export const promptVariableMaxOccurrences = 4_096;
export const promptVariableMaxNameLength = 64;

export interface PromptVariableEntry {
  name: string;
  value: string;
}

export interface PromptVariableTemplateRequest {
  template: string;
  variables: PromptVariableEntry[];
}

export interface PromptVariableUsage {
  name: string;
  occurrences: number;
  empty: boolean;
}

export interface PromptVariableTemplateSummary {
  definitions: number;
  variablesUsed: number;
  occurrences: number;
  unusedVariables: number;
  emptyValues: number;
  templateUtf8Bytes: number;
  variableDataUtf8Bytes: number;
  renderedUtf8Bytes: number;
}

export interface PromptVariableTemplateResult {
  version: 1;
  rendered: string;
  usage: PromptVariableUsage[];
  unusedNames: string[];
  diagnostics: ToolWarning[];
  summary: PromptVariableTemplateSummary;
  reportJson: string;
}
