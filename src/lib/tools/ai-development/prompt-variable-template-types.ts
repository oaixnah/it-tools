import type { ToolWarning } from "../types";
import { aiDevelopmentMaxUtf8Bytes } from "./module-contract";

export const promptVariableMaxUtf8Bytes = aiDevelopmentMaxUtf8Bytes;
export const promptVariableMaxRenderedUtf8Bytes = aiDevelopmentMaxUtf8Bytes;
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
